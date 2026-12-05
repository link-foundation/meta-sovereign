import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAssignmentPublisher } from '../src/assignments/service.js';
import {
  assignmentImagePreview,
  inspectAssignmentImage,
} from '../src/assignments/source-image.js';
import { testAssignmentCommand } from '../src/cli/test-assignment-command.js';
import { startServer } from '../src/server/index.js';
import {
  encodeWire,
  LINO_BINARY,
  LINO_TEXT,
  readWireResponse,
} from '../src/transport/lino.js';
import { createFormsApi } from '../src/web/forms-api.js';
import { assignmentPublisherFixture } from '../../experiments/issue-56/assignment-publisher-fixture.mjs';

import {
  assignmentImageText,
  assignmentRussianImageText,
  readAssignmentGifFixture,
  readAssignmentImageFixture,
  readAssignmentPhotoFixture,
  readAssignmentRussianImageFixture,
  readAssignmentWebpFixture,
} from '../../experiments/issue-56/assignment-image-fixture.mjs';
import { assignmentDocxImageFixture } from '../../experiments/issue-56/assignment-docx-fixture.mjs';
import { assignmentScanFixture } from '../../experiments/issue-56/assignment-pdf-fixture.mjs';

const sourceUrl = 'https://instructions.example.test/assignment';
const resolvedUrl = 'https://instructions.example.test/instructions.png';
const text = assignmentImageText;
const png = await readAssignmentImageFixture();
const digest = createHash('sha256').update(png).digest('hex');
const capture = {
  requestedUrl: sourceUrl,
  url: resolvedUrl,
  capturedAt: '2026-01-01T00:00:00Z',
  image: { type: 'image/png', sha256: digest, width: 420, height: 190 },
};

const readImage = async (_url, { preview }) => ({
  ...capture,
  ...(preview && { preview: png.toString('base64') }),
});

test('a linked JPEG yields the exact bounded image metadata and preview', async () => {
  const photo = await readAssignmentPhotoFixture();
  const image = await inspectAssignmentImage(photo, 'image/jpeg');
  assert.deepEqual(image, {
    type: 'image/jpeg',
    sha256: createHash('sha256').update(photo).digest('hex'),
    width: 420,
    height: 190,
  });
  const preview = photo.toString('base64');
  assert.equal(await assignmentImagePreview(preview, image), preview);
  await assert.rejects(inspectAssignmentImage(photo, 'image/png'), {
    code: 'assignment-source-unreadable',
  });
});

test('JPEG review rejects truncated, oversized and multi-picture captures', async () => {
  const photo = await readAssignmentPhotoFixture();
  const frame = photo.indexOf(Buffer.from([0xff, 0xc0]));
  assert.ok(frame > 0);
  const scan = photo.indexOf(Buffer.from([0xff, 0xda]));
  assert.ok(scan > frame);
  const emptyScan = Buffer.concat([
    photo.subarray(0, scan + 2 + photo.readUInt16BE(scan + 2)),
    photo.subarray(-2),
  ]);
  const tooWide = Buffer.from(photo);
  tooWide.writeUInt16BE(4097, frame + 7);
  const invalidComponents = Buffer.from(photo);
  invalidComponents[frame + 9] = 0;
  const multiPicture = Buffer.concat([
    photo.subarray(0, 2),
    Buffer.from([0xff, 0xe2, 0, 6, 0x4d, 0x50, 0x46, 0]),
    photo.subarray(2),
  ]);
  for (const invalid of [
    photo.subarray(0, -2),
    emptyScan,
    tooWide,
    invalidComponents,
    multiPicture,
    Buffer.concat([photo, photo]),
    new Uint8Array(512 * 1024 + 1),
  ]) {
    await assert.rejects(inspectAssignmentImage(invalid, 'image/jpeg'), {
      code: 'assignment-source-unreadable',
    });
  }
});

const webp = await readAssignmentWebpFixture();
const gif = await readAssignmentGifFixture();
const gifComment = 13 + 3 * (2 << (gif[10] & 7));
const gifFrame = gifComment + 4 + gif[gifComment + 2];

test('a linked still GIF retains its logical screen and exact review bytes', async () => {
  const legacy = Buffer.concat([
    Buffer.from('GIF87a'),
    gif.subarray(6, gifComment),
    gif.subarray(gifFrame),
  ]);
  const displayControl = Buffer.concat([
    gif.subarray(0, gifFrame),
    Buffer.from([0x21, 0xf9, 4, 0, 0, 0, 0, 0]),
    gif.subarray(gifFrame),
  ]);
  for (const bytes of [gif, legacy, displayControl]) {
    assert.deepEqual(await inspectAssignmentImage(bytes, 'image/gif'), {
      type: 'image/gif',
      sha256: createHash('sha256').update(bytes).digest('hex'),
      width: 420,
      height: 190,
    });
  }
});

test('GIF instruction images refuse multiple graphics and malformed containers', async () => {
  assert.equal(gif.readUInt16BE(gifComment), 0x21fe);
  assert.equal(gif[gifFrame], 0x2c);
  const overflow = Buffer.from(gif);
  overflow.writeUInt16LE(1, gifFrame + 1);
  const unsupportedGraphic = Buffer.from([0x21, 0x01, 0]);
  const brokenControl = Buffer.from([0x21, 0xf9, 4, 0, 0, 0, 0, 1]);
  for (const invalid of [
    gif.subarray(0, -1),
    Buffer.concat([gif, Buffer.alloc(1)]),
    Buffer.concat([gif.subarray(0, -1), gif.subarray(gifFrame)]),
    Buffer.concat([
      gif.subarray(0, gifFrame),
      unsupportedGraphic,
      gif.subarray(gifFrame),
    ]),
    Buffer.concat([
      gif.subarray(0, gifFrame),
      brokenControl,
      gif.subarray(gifFrame),
    ]),
    overflow,
    png,
  ]) {
    await assert.rejects(inspectAssignmentImage(invalid, 'image/gif'), {
      code: 'assignment-source-unreadable',
    });
  }
});
const extendedWebp = (frame, flags = 0, width = 420, height = 190) => {
  const header = Buffer.alloc(18);
  header.write('VP8X');
  header.writeUInt32LE(10, 4);
  header[8] = flags;
  header.writeUIntLE(width - 1, 12, 3);
  header.writeUIntLE(height - 1, 15, 3);
  const result = Buffer.concat([webp.subarray(0, 12), header, frame]);
  result.writeUInt32LE(result.length - 8, 4);
  return result;
};

test('capture validates and hashes both WebP bitstreams and the still canvas', async () => {
  for (const bytes of [
    webp,
    await readAssignmentWebpFixture(true),
    extendedWebp(webp.subarray(12)),
  ]) {
    const image = await inspectAssignmentImage(bytes, 'image/webp');
    assert.deepEqual(image, {
      type: 'image/webp',
      sha256: createHash('sha256').update(bytes).digest('hex'),
      width: 420,
      height: 190,
    });
    const preview = bytes.toString('base64');
    assert.equal(await assignmentImagePreview(preview, image), preview);
  }
});

test('WebP capture refuses animation, inconsistent dimensions and malformed containers', async () => {
  const frame = webp.subarray(12);
  const duplicate = extendedWebp(Buffer.concat([frame, frame]));
  const badVersion = Buffer.from(webp);
  badVersion[24] |= 0x20;
  const extraChunk = Buffer.concat([frame, Buffer.from('ANIM\x02\0\0\0\0\0')]);
  for (const bytes of [
    extendedWebp(frame, 0x02),
    extendedWebp(extraChunk),
    extendedWebp(frame, 0, 419),
    extendedWebp(frame, 0, 4097, 4097),
    badVersion,
    duplicate,
    webp.subarray(0, -2),
    Buffer.concat([webp, Buffer.alloc(2)]),
    new Uint8Array(512 * 1024 + 1),
    png,
  ]) {
    await assert.rejects(inspectAssignmentImage(bytes, 'image/webp'), {
      code: 'assignment-source-unreadable',
    });
  }
});

test('the image reader refuses oversized, animated, truncated and mislabeled bytes', async () => {
  assert.deepEqual(await inspectAssignmentImage(png), capture.image);
  const tooWide = Buffer.from(png);
  tooWide.writeUInt32BE(5000, 16);
  const animated = Buffer.from(png);
  animated.write('acTL', 37);
  for (const invalid of [
    tooWide,
    animated,
    png.subarray(0, -1),
    new Uint8Array(512 * 1024 + 1),
    Buffer.from('<svg></svg>'),
  ]) {
    await assert.rejects(inspectAssignmentImage(invalid), {
      code: 'assignment-source-unreadable',
    });
  }
  await assert.rejects(assignmentImagePreview('%%%%', capture.image), {
    code: 'assignment-source-unreadable',
  });
  await assert.rejects(
    assignmentImagePreview(png.toString('base64'), {
      ...capture.image,
      sha256: 'a'.repeat(64),
    }),
    { code: 'assignment-source-changed' }
  );
});

test('offer a transcription suggestion only for the explicitly selected image fingerprint', async (t) => {
  const env = await assignmentPublisherFixture();
  const suggestionText = 'Assess the warehouse invent0ry process.';
  const recognition = [];
  let url = resolvedUrl;
  const publisher = createAssignmentPublisher({
    ...env,
    readSource: async (...args) => ({ ...(await readImage(...args)), url }),
    recognizeImage: async ({ evidence, preview }, signal, language) => {
      signal.throwIfAborted();
      assert.equal(preview, png.toString('base64'));
      recognition.push(evidence.fingerprint);
      if (language === 'rus') {
        return 'Проверьте складские запасы.';
      }
      return suggestionText;
    },
  });
  t.after(env.publisher.stop);
  t.after(publisher.stop);
  const input = { ...env.input, sourceUrl };
  const [document] = (await publisher.inspectSource(input)).documents;
  const { fingerprint } = document.evidence;
  assert.equal(document.suggestion, undefined);
  assert.deepEqual(recognition, []);
  const [suggested] = (
    await publisher.inspectSource({ ...input, recognize: fingerprint })
  ).documents;
  assert.deepEqual(suggested.suggestion, {
    fingerprint,
    language: 'eng',
    text: suggestionText,
  });
  const [russian] = (
    await publisher.inspectSource({
      ...input,
      recognize: fingerprint,
      recognitionLanguage: 'rus',
    })
  ).documents;
  assert.deepEqual(russian.suggestion, {
    fingerprint,
    language: 'rus',
    text: 'Проверьте складские запасы.',
  });
  for (const invalid of [
    { recognize: fingerprint, recognitionLanguage: 'eng+rus' },
    { recognitionLanguage: 'rus' },
  ]) {
    await assert.rejects(publisher.inspectSource({ ...input, ...invalid }), {
      code: 'assignment-input',
    });
  }
  await assert.rejects(publisher.draft(input), {
    code: 'assignment-image-review-required',
  });
  await assert.rejects(publisher.inspectSource({ ...input, recognize: true }), {
    code: 'assignment-input',
  });
  url = 'https://instructions.example.test/replaced.png';
  await assert.rejects(
    publisher.inspectSource({ ...input, recognize: fingerprint }),
    { code: 'assignment-source-changed' }
  );
  assert.deepEqual(recognition, [fingerprint, fingerprint]);
  assert.equal(env.state.modelCalls.length, 0);
  url = resolvedUrl;
  await publisher.draft({
    ...input,
    sourceTranscriptions: [{ url: sourceUrl, fingerprint, text }],
  });
  assert.equal(
    JSON.parse(env.state.modelCalls[0].prompt).linkedInstructions.text,
    text
  );
  assert.ok(!env.state.calls.includes('create'));
});

for (const language of ['eng', 'rus']) {
  test(
    `local ${language} recognition works in both assignment Lino transports and the CLI`,
    { timeout: 25000 },
    async (t) => {
      const env = await assignmentPublisherFixture();
      t.after(env.publisher.stop);
      const bytes =
        language === 'rus' ? await readAssignmentRussianImageFixture() : png;
      const source = {
        ...capture,
        image: await inspectAssignmentImage(bytes, 'image/png'),
      };
      const recognitionLanguage = language === 'rus' ? language : undefined;
      const server = await startServer({
        store: env.store,
        port: 0,
        log: null,
        enableSync: false,
        enableHandlers: false,
        automations: { scheduler: false },
        answerModel: { draft: env.modelRunner, stop: async () => {} },
        forms: {
          readAssignmentSource: async (_url, { preview }) => ({
            ...source,
            ...(preview && { preview: bytes.toString('base64') }),
          }),
        },
      });
      t.after(() => server.close());
      const base = `http://127.0.0.1:${server.port}`;
      for (const media of [LINO_TEXT, LINO_BINARY]) {
        const report = async (path, body) =>
          readWireResponse(
            await fetch(base + path, {
              method: 'POST',
              headers: { accept: media, 'content-type': media },
              body: encodeWire(body, media),
            })
          );
        const api = createFormsApi({
          report,
          local: {},
          get: async () => null,
        });
        const [{ evidence }] = (
          await api.inspectFormAssignmentSource({ sourceUrl })
        ).documents;
        const [image] = (
          await api.inspectFormAssignmentSource({
            sourceUrl,
            recognize: evidence.fingerprint,
            recognitionLanguage,
          })
        ).documents;
        assert.equal(image.suggestion.fingerprint, evidence.fingerprint);
        assert.equal(image.suggestion.language, language);
        assert.ok(
          image.suggestion.text.includes(
            language === 'rus'
              ? assignmentRussianImageText
              : 'Assess the warehouse inventory process.'
          ),
          image.suggestion.text
        );
        const remoteCli = testAssignmentCommand({
          openStore: () => assert.fail('remote inspect opened a local store'),
        });
        const receipts = [];
        await remoteCli(
          {
            'inspect-source': sourceUrl,
            recognize: evidence.fingerprint,
            'recognition-language': recognitionLanguage,
            server: base,
            binary: media === LINO_BINARY,
          },
          (line) => receipts.push(JSON.parse(line))
        );
        assert.deepEqual(receipts[0].documents[0].suggestion, image.suggestion);
        await assert.rejects(
          remoteCli({ recognize: evidence.fingerprint }),
          /only with --inspect-source/u
        );
      }
      assert.equal(env.state.modelCalls.length, 0);
    }
  );
}

test('inspect and review the exact image before drafting or restoring assignment instructions', async (t) => {
  const env = await assignmentPublisherFixture();
  let current = capture;
  const publisher = createAssignmentPublisher({
    ...env,
    readSource: async (url, { preview }) => {
      assert.equal(url, sourceUrl);
      return {
        ...current,
        ...(preview ? { preview: png.toString('base64') } : {}),
      };
    },
  });
  t.after(env.publisher.stop);
  t.after(publisher.stop);
  const input = { ...env.input, sourceUrl };
  const inspected = await publisher.inspectSource(input);
  const [document] = inspected.documents;
  assert.equal(document.evidence.requestedUrl, sourceUrl);
  assert.equal(document.evidence.url, resolvedUrl);
  assert.equal(document.evidence.scope, 'image-transcription-required');
  assert.equal(document.preview, png.toString('base64'));
  assert.deepEqual(document.evidence.image, capture.image);
  assert.equal(env.state.modelCalls.length, 0);
  await assert.rejects(publisher.draft(input), {
    code: 'assignment-image-review-required',
  });
  const reviewed = {
    ...input,
    sourceTranscriptions: [
      { url: sourceUrl, fingerprint: document.evidence.fingerprint, text },
    ],
  };
  current = { ...capture, image: { ...capture.image, sha256: 'a'.repeat(64) } };
  await assert.rejects(publisher.draft(reviewed), {
    code: 'assignment-source-changed',
  });
  current = {
    ...capture,
    url: 'https://instructions.example.test/other.png',
  };
  await assert.rejects(publisher.draft(reviewed), {
    code: 'assignment-source-changed',
  });
  assert.equal(env.state.modelCalls.length, 0);
  current = capture;
  const { draft } = await publisher.draft(reviewed);
  assert.equal(draft.sourceEvidence.scope, 'reviewed-image-text');
  assert.deepEqual(draft.sourceEvidence.image, capture.image);
  assert.ok(env.state.modelCalls[0].prompt.includes(text));
  assert.ok(!JSON.stringify(draft).includes(document.preview));
  assert.deepEqual((await publisher.restore(input)).draft, draft);
  const record = await env.store.get(draft.id);
  record.source.image.sha256 = 'a'.repeat(64);
  await env.store.put(record);
  await assert.rejects(publisher.publish({ draftId: draft.id }), {
    code: 'assignment-source-changed',
  });
  assert.ok(!env.state.calls.includes('create'));
});

const verifyTranscriptionProtocols = (format, imageCapture, nativeText) =>
  test(
    `reviewed ${format} transcription works through both Lino encodings and a private CLI file`,
    { timeout: 15000 },
    async (t) => {
      const env = await assignmentPublisherFixture();
      t.after(env.publisher.stop);
      const staging = await mkdtemp(
        join(tmpdir(), 'assignment-transcription-')
      );
      t.after(() => rm(staging, { recursive: true, force: true }));
      const file = join(staging, 'transcription.lino');
      const readSource = async (url, options) => ({
        ...(await readImage(url, options)),
        ...imageCapture,
      });
      const server = await startServer({
        store: env.store,
        port: 0,
        log: null,
        enableSync: false,
        enableHandlers: false,
        automations: { scheduler: false },
        answerModel: { draft: env.modelRunner, stop: async () => {} },
        forms: {
          readAssignmentSource: readSource,
          assignmentGithub: env.github,
        },
      });
      t.after(() => server.close());
      const base = `http://127.0.0.1:${server.port}`;
      const readDraftEvidence = ({ sourceEvidence }) =>
        nativeText ? sourceEvidence.pdfReview : sourceEvidence.image;
      const expectedCapture = nativeText
        ? { pdfSha256: imageCapture.pdfSha256 }
        : imageCapture.image;
      let reviews;
      for (const media of [LINO_TEXT, LINO_BINARY]) {
        const report = async (path, body) =>
          readWireResponse(
            await fetch(base + path, {
              method: 'POST',
              headers: { accept: media, 'content-type': media },
              body: encodeWire(body, media),
            })
          );
        const api = createFormsApi({
          report,
          local: {},
          get: async () => null,
        });
        const remoteCli = testAssignmentCommand({
          openStore: () => assert.fail('remote inspect opened a local store'),
        });
        const receipts = [];
        await remoteCli(
          {
            'inspect-source': sourceUrl,
            server: base,
            binary: media === LINO_BINARY,
          },
          (line) => receipts.push(JSON.parse(line))
        );
        const input = {
          standalone: true,
          target: 'fixture-owner/image-assignment',
          sourceUrl,
          visibility: 'private',
        };
        const inspected = await api.inspectFormAssignmentSource(input);
        assert.deepEqual(
          inspected.documents[0].evidence,
          receipts[0].documents[0].evidence
        );
        reviews = [
          {
            url: sourceUrl,
            fingerprint: inspected.documents[0].evidence.fingerprint,
            ...(nativeText ? { pages: [{ page: 2, text }] } : { text }),
          },
        ];
        const { draft } = await api.draftFormAssignment({
          ...input,
          sourceTranscriptions: reviews,
        });
        assert.partialDeepStrictEqual(
          readDraftEvidence(draft),
          expectedCapture
        );
        assert.deepEqual((await api.restoreFormAssignment(input)).draft, draft);
        await assert.rejects(
          api.draftFormAssignment({
            ...input,
            sourceTranscriptions: [...reviews, ...reviews],
          })
        );
      }
      await writeFile(file, encodeWire(reviews, LINO_TEXT), { mode: 0o600 });
      const cli = testAssignmentCommand({
        openStore: async () => env.store,
        readAssignmentSource: readSource,
        assignmentGithub: env.github,
        modelRunner: env.modelRunner,
      });
      const receipts = [];
      const args = {
        _: ['fixture-owner/cli-image'],
        source: sourceUrl,
        'source-transcriptions': file,
        'dry-run': true,
      };
      assert.equal(
        await cli(args, (line) => receipts.push(JSON.parse(line))),
        0
      );
      assert.partialDeepStrictEqual(
        readDraftEvidence(receipts[0].draft),
        expectedCapture
      );
      assert.equal(env.state.modelCalls.length, 3);
      assert.ok(
        env.state.modelCalls.every(
          ({ prompt }) =>
            JSON.parse(prompt).assignment ===
            [nativeText, text].filter(Boolean).join('\n\n')
        )
      );
      assert.ok(!env.state.calls.includes('create'));
    }
  );

verifyTranscriptionProtocols('image', capture);
verifyTranscriptionProtocols('WebP', {
  ...capture,
  url: 'https://instructions.example.test/instructions.webp',
  image: {
    ...capture.image,
    type: 'image/webp',
    sha256: createHash('sha256').update(webp).digest('hex'),
  },
  preview: webp.toString('base64'),
});
verifyTranscriptionProtocols('GIF', {
  ...capture,
  url: 'https://instructions.example.test/instructions.gif',
  image: {
    ...capture.image,
    type: 'image/gif',
    sha256: createHash('sha256').update(gif).digest('hex'),
  },
  preview: gif.toString('base64'),
});
verifyTranscriptionProtocols('PDF scan', {
  ...capture,
  url: 'https://instructions.example.test/instructions.pdf',
  image: {
    ...capture.image,
    pdfSha256: createHash('sha256')
      .update(assignmentScanFixture(await readAssignmentPhotoFixture()))
      .digest('hex'),
  },
});

const nativeText = 'Use the attached scan as supporting evidence.';
const pdfSha256 = 'f'.repeat(64);
verifyTranscriptionProtocols(
  'mixed PDF',
  {
    url: 'https://instructions.example.test/instructions.pdf',
    image: undefined,
    preview: undefined,
    pdfSha256,
    pdfPages: [
      { text: nativeText },
      {
        image: { ...capture.image, pdfSha256 },
        preview: png.toString('base64'),
      },
    ],
  },
  nativeText
);

verifyTranscriptionProtocols('Word picture', {
  ...capture,
  url: 'https://instructions.example.test/instructions.docx',
  image: {
    ...capture.image,
    docxSha256: createHash('sha256')
      .update(assignmentDocxImageFixture(png))
      .digest('hex'),
  },
});
