import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { inflateSync } from 'node:zlib';
import { createAssignmentSourceReader } from '../src/assignments/source-reader.js';
import {
  assignmentSourceReceipt,
  checkSavedAssignmentSource,
  inspectAssignmentSource,
  resolveAssignmentSource,
} from '../src/assignments/source.js';
import {
  assignmentImageMetadata,
  assignmentImagePreview,
} from '../src/assignments/source-image.js';
import { inspectFormAssignmentSource as inspectInWeb } from '../src/web/form-assignment-publisher-api.js';
import {
  REVIEWABLE_PDF_SCOPE,
  REVIEWED_PDF_SCOPE,
} from '../src/assignments/source-pdf-parts.js';
import { zipOf } from './helpers/zip-fixture.js';
import {
  assignmentDocxFixture,
  assignmentDocxImageFixture,
  assignmentDocxLinkFixture,
  defaultWordPictureSection,
  DOCX_INSTRUCTIONS,
  DOCX_LINK_LABEL,
  DOCX_TYPE,
} from '../../experiments/issue-56/assignment-docx-fixture.mjs';
import {
  assignmentPdfFixture,
  assignmentPdfLinkFixture,
  assignmentScanFixture,
  assignmentScanPagesFixture,
  PDF_INSTRUCTION_PAGES,
  PDF_LINK_LABEL,
} from '../../experiments/issue-56/assignment-pdf-fixture.mjs';
import {
  readAssignmentImageFixture,
  readAssignmentPhotoFixture,
  readAssignmentSecondScanFixture,
} from '../../experiments/issue-56/assignment-image-fixture.mjs';

const requested = 'https://assignments.example.test/start';
const resolved = 'https://instructions.example.test/attachment';

const fixture = (
  data,
  {
    status = 200,
    delayed = false,
    displayed = false,
    type = 'application/pdf',
  } = {}
) => {
  const page = new EventEmitter();
  const frame = {};
  const events = [];
  let url;
  let route;
  const emitDownload = () =>
    page.emit('download', {
      url: () => resolved,
      cancel: async () => events.push('download-cancelled'),
    });
  page.mainFrame = () => frame;
  page.waitForEvent = async (event, { timeout }) => {
    assert.equal(delayed, true);
    assert.equal(event, 'download');
    assert.equal(timeout, 1000);
    emitDownload();
  };
  page.context = () => ({
    newPage: async () => ({
      route: async (_matcher, handler) => (route = handler),
      async goto(target) {
        url = target;
        await route({ fulfill: async () => events.push('marker') });
      },
      url: () => url,
      async evaluate(_fn, input) {
        assert.equal(input.url, resolved);
        assert.equal(new URL(url).origin, new URL(resolved).origin);
        return { type, base64: data.toString('base64') };
      },
      close: async () => events.push('page-closed'),
    }),
  });
  const read = createAssignmentSourceReader({
    openSession: async (options) => {
      assert.equal(options.slot, 'assignment-source');
      return {
        page,
        commander: {
          async goto() {
            page.emit('response', {
              request: () => ({ isNavigationRequest: () => true }),
              frame: () => frame,
              status: () => (delayed ? 302 : status),
              url: () => (delayed ? requested : resolved),
              headers: () => ({
                'content-type': type,
                ...(displayed
                  ? {
                      'content-disposition':
                        'attachment; filename="instructions.md"',
                    }
                  : {}),
              }),
            });
            if (displayed) {
              return { navigated: true, verified: true, status: 'ready' };
            }
            if (!delayed) {
              emitDownload();
            }
            throw new Error('Download is starting');
          },
          evaluate: async () => assert.fail('PDF viewer is not instructions'),
        },
        close: async () => events.push('session-closed'),
      };
    },
  });
  return { read, events, page };
};

test('a PDF exposes visible instruction links for explicit selection', async () => {
  const target = new URL('/details?version=1', resolved).href;
  const original = fixture(
    assignmentPdfLinkFixture('/details?version=1#intro')
  );
  let doc = original;
  const opened = [];
  const context = {
    signal: new AbortController().signal,
    readSource: async (url, options) => {
      opened.push(url);
      if (url === requested) {
        return doc.read(url, options);
      }
      assert.equal(url, target);
      return {
        text: 'Keep a reproducible audit log.',
        title: '',
        requestedUrl: url,
        url,
        capturedAt: new Date().toISOString(),
        scope: 'visible-document-text',
        complete: true,
      };
    },
  };
  const input = { sourceUrl: requested };
  const { documents } = await inspectAssignmentSource(context, input);
  assert.deepEqual(documents[0].links, [
    { label: PDF_LINK_LABEL, url: target },
  ]);
  assert.deepEqual(opened, [requested]);

  const selected = { ...input, sourceLinks: [{ from: resolved, url: target }] };
  const result = await resolveAssignmentSource(context, selected);
  assert.equal(
    result.source.additional[0].document.text,
    'Keep a reproducible audit log.'
  );
  assert.deepEqual(opened, [requested, requested, target]);

  doc = fixture(assignmentPdfLinkFixture('/details?version=2'));
  await assert.rejects(resolveAssignmentSource(context, selected), {
    code: 'assignment-source-changed',
  });
  assert.deepEqual(opened, [requested, requested, target, requested]);

  const credentials = new URL('https://example.test/');
  credentials.username = 'fixture-user';
  credentials.password = 'fixture-password';
  doc = fixture(assignmentPdfLinkFixture(credentials.href));
  const unsafe = await inspectAssignmentSource(context, input);
  assert.deepEqual(unsafe.documents[0].links, []);
});

test('a linked Word document retains its exact body text and attachment provenance', async () => {
  const { read, events } = fixture(assignmentDocxFixture(), {
    type: DOCX_TYPE,
    delayed: true,
  });
  const source = await read(requested);
  assert.equal(source.text, DOCX_INSTRUCTIONS);
  assert.equal(source.scope, 'docx-body-text');
  assert.equal(source.requestedUrl, requested);
  assert.equal(source.url, resolved);
  assert.ok(events.includes('download-cancelled'));
  assert.ok(events.includes('session-closed'));
  const { evidence } = await assignmentSourceReceipt(source, requested);
  const altered = await assignmentSourceReceipt(
    { ...source, text: source.text.replace('café', 'coffee') },
    requested
  );
  assert.notEqual(evidence.fingerprint, altered.evidence.fingerprint);
});

test('a linked Word picture requires a review tied to the exact attachment bytes', async () => {
  const bytes = await readAssignmentImageFixture();
  const data = assignmentDocxImageFixture(bytes);
  const updated = assignmentDocxImageFixture(bytes, {
    label: 'Updated drawing name',
  });
  const reader = (doc) => fixture(doc, { type: DOCX_TYPE, delayed: true });
  const original = reader(data);
  const changed = reader(updated);
  let current = original;
  const context = {
    readSource: (url, options) => current.read(url, options),
    signal: new AbortController().signal,
  };
  const input = { sourceUrl: requested };
  const {
    documents: [document],
  } = await inspectAssignmentSource(context, input);
  const { evidence, preview } = document;
  assert.equal(evidence.scope, 'image-transcription-required');
  assert.equal(evidence.requestedUrl, requested);
  assert.equal(evidence.url, resolved);
  assert.deepEqual(evidence.image, {
    type: 'image/png',
    sha256: createHash('sha256').update(bytes).digest('hex'),
    width: 420,
    height: 190,
    docxSha256: createHash('sha256').update(data).digest('hex'),
  });
  assert.equal(preview, bytes.toString('base64'));
  assert.throws(
    () =>
      assignmentImageMetadata({
        ...evidence.image,
        pdfSha256: evidence.image.docxSha256,
      }),
    { code: 'assignment-source-unreadable' }
  );
  assert.ok(original.events.includes('session-closed'));
  await assert.rejects(resolveAssignmentSource(context, input), {
    code: 'assignment-image-review-required',
  });
  const sourceTranscriptions = [
    {
      url: requested,
      fingerprint: evidence.fingerprint,
      text: 'Keep a reproducible audit log.',
    },
  ];
  current = changed;
  await assert.rejects(
    resolveAssignmentSource(context, { ...input, sourceTranscriptions }),
    { code: 'assignment-source-changed' }
  );
  current = original;
  const { source, evidence: accepted } = await resolveAssignmentSource(
    context,
    { ...input, sourceTranscriptions }
  );
  assert.equal(source.text, sourceTranscriptions[0].text);
  assert.deepEqual(accepted.image, evidence.image);
  assert.ok(!JSON.stringify(source).includes(preview));
});

test('a linked Word file displays a validated embedded JPEG', async () => {
  const photo = await readAssignmentPhotoFixture();
  const { read } = fixture(
    assignmentDocxImageFixture(photo, {
      extension: 'jpg',
      transform: (body) =>
        body
          .replace(
            '<pic:cNvPicPr/>',
            '<pic:cNvPicPr><a:picLocks noChangeAspect="1"/></pic:cNvPicPr>'
          )
          .replace(
            '<a:ext uri="{28A0092B-C50C-407E-A947-70E740481C1C}"/>',
            '<a:ext uri="{28A0092B-C50C-407E-A947-70E740481C1C}"><a14:useLocalDpi xmlns:a14="http://schemas.microsoft.com/office/drawing/2010/main" val="0"/></a:ext>'
          ) + defaultWordPictureSection,
    }),
    {
      type: DOCX_TYPE,
      delayed: true,
    }
  );
  const source = await read(requested, { preview: true });
  assert.equal(source.image.type, 'image/jpeg');
  assert.equal(source.preview, photo.toString('base64'));
});

test('a Word picture refuses layouts, relationships and images outside the supported subset', async () => {
  const bytes = await readAssignmentImageFixture();
  const variants = [
    {
      mode: 'External',
      target: 'https://instructions.example.test/picture.png',
    },
    { target: 'media/../instructions.png' },
    { type: 'image/jpeg' },
    { extension: 'jpg' },
    { includeImage: false },
    { duplicateImage: true },
    { duplicateRelation: true },
    { transform: (body) => body + body },
    {
      transform: (body) =>
        `${body}<w:p><w:r><w:t>More instructions</w:t></w:r></w:p>`,
    },
    { transform: (body) => body.replaceAll('wp:inline', 'wp:anchor') },
    {
      transform: (body) =>
        body + defaultWordPictureSection.replace('w:w="12240"', 'w:w="7000"'),
    },
    {
      transform: (body) =>
        body +
        defaultWordPictureSection.replace('<w:cols ', '<w:cols w:num="2" '),
    },
    {
      transform: (body) =>
        body +
        defaultWordPictureSection.replace(
          '<w:pgSz',
          '<w:headerReference/><w:pgSz'
        ),
    },
    { transform: (body) => body.replace('<a:xfrm>', '<a:xfrm rot="900000">') },
    { transform: (body) => body.replace('<a:xfrm>', '<a:xfrm flipH="1">') },
    {
      transform: (body) =>
        body.replace('<a:stretch>', '<a:srcRect l="30000"/><a:stretch>'),
    },
    { transform: (body) => body.replace('r:embed=', 'r:link=') },
    { transform: (body) => body.replace('<wp:docPr', '<wp:docPr hidden="1"') },
  ];
  for (const variant of variants) {
    const { read, events } = fixture(
      assignmentDocxImageFixture(bytes, variant),
      {
        type: DOCX_TYPE,
        delayed: true,
      }
    );
    await assert.rejects(read(requested, { preview: true }), {
      code: 'assignment-source-unreadable',
    });
    assert.ok(events.includes('session-closed'));
  }
});

test('a Word attachment exposes an authored instruction link for explicit selection', async () => {
  const settings = { type: DOCX_TYPE, delayed: true };
  const target = 'https://instructions.example.test/details?version=1&lang=en';
  const stale = `${target}&revision=2`;
  const source = fixture(
    assignmentDocxLinkFixture(`${target}#start`),
    settings
  );
  const updated = fixture(assignmentDocxLinkFixture(stale), settings);
  let doc = source;
  const opened = [];
  const signal = new AbortController().signal;
  const context = {
    signal,
    readSource: async (url, options) => {
      opened.push(url);
      if (url === requested) {
        return doc.read(url, options);
      }
      assert.equal(url, target);
      return {
        text: 'Keep a reproducible audit log.',
        title: '',
        requestedUrl: url,
        url,
        capturedAt: new Date().toISOString(),
        scope: 'visible-document-text',
        complete: true,
      };
    },
  };
  const root = { sourceUrl: requested };
  const { documents } = await inspectAssignmentSource(context, root);
  assert.deepEqual(documents[0].links, [
    { label: DOCX_LINK_LABEL, url: target },
  ]);
  assert.deepEqual(opened, [requested]);
  const selection = { ...root, sourceLinks: [{ from: resolved, url: target }] };
  const result = await resolveAssignmentSource(context, selection);
  assert.equal(
    result.source.text,
    `${DOCX_INSTRUCTIONS}\n${DOCX_LINK_LABEL}Documentation`
  );
  assert.equal(
    result.source.additional[0].document.text,
    'Keep a reproducible audit log.'
  );
  assert.deepEqual(opened, [requested, requested, target]);
  doc = updated;
  await assert.rejects(resolveAssignmentSource(context, selection), {
    code: 'assignment-source-changed',
  });
  const latest = await inspectAssignmentSource(context, root);
  assert.notEqual(
    latest.documents[0].evidence.fingerprint,
    documents[0].evidence.fingerprint
  );
  assert.deepEqual(opened.slice(3), [requested, requested]);
});

test('a linked Word document must have complete supported body text', async () => {
  const oversized = 'a'.repeat(260 * 1024);
  const archive = assignmentDocxFixture(
    `<w:p><w:r><w:t>${oversized}</w:t></w:r></w:p>`
  );
  const wrongClaim = Buffer.from(archive);
  const documentEntry = wrongClaim.lastIndexOf('word/document.xml') - 46;
  wrongClaim.writeUInt32LE(512, documentEntry + 24);
  const credentialsUrl = new URL('https://instructions.example.test/guide');
  credentialsUrl.username = 'fixture-user';
  credentialsUrl.password = 'fixture-password';

  for (const data of [
    zipOf([['word/document.xml', '<document/>']]),
    assignmentDocxFixture('<w:p><w:r><w:drawing/></w:r></w:p>'),
    assignmentDocxFixture('<w:p><w:r><w:fldChar/></w:r></w:p>'),
    assignmentDocxFixture(
      '<w:p><w:r><w:rPr><w:vanish/></w:rPr><w:t>Hidden</w:t></w:r></w:p>'
    ),
    assignmentDocxFixture('<w:p><w:r><w:t>Cut off</w:t>'),
    assignmentDocxLinkFixture('https://instructions.example.test/guide', {
      duplicate: true,
    }),
    assignmentDocxLinkFixture('https://instructions.example.test/guide', {
      id: 'rId7',
    }),
    assignmentDocxLinkFixture('https://instructions.example.test/guide', {
      mode: 'Internal',
    }),
    assignmentDocxLinkFixture(credentialsUrl.href),
    assignmentDocxLinkFixture('file:///example.txt'),
    archive,
    wrongClaim,
  ]) {
    const { read, events } = fixture(data, { type: DOCX_TYPE, delayed: true });
    await assert.rejects(read(requested), {
      code: 'assignment-source-unreadable',
    });
    assert.ok(events.includes('session-closed'));
  }
});

test('PDF navigation reads every text page and freezes a distinct source scope', async () => {
  const { read, events, page } = fixture(assignmentPdfFixture());
  const source = await read(requested);
  assert.equal(source.requestedUrl, requested);
  assert.equal(source.url, resolved);
  assert.equal(source.scope, 'pdf-text-layer');
  assert.equal(source.text, PDF_INSTRUCTION_PAGES.join('\n\n'));
  const { evidence } = await assignmentSourceReceipt(source, requested);
  assert.equal(Object.hasOwn(evidence, 'text'), false);
  const html = await assignmentSourceReceipt(
    { ...source, scope: 'visible-document-text' },
    requested
  );
  assert.notEqual(evidence.fingerprint, html.evidence.fingerprint);
  assert.deepEqual(events, [
    'download-cancelled',
    'marker',
    'page-closed',
    'session-closed',
  ]);
  assert.deepEqual(page.eventNames(), []);
});

test('a delayed owned download binds the final URL before the verified PDF fetch', async () => {
  const { read, events } = fixture(assignmentPdfFixture(), { delayed: true });
  const source = await read(requested);
  assert.equal(source.url, resolved);
  assert.equal(source.text, PDF_INSTRUCTION_PAGES.join('\n\n'));
  assert.deepEqual(events, [
    'download-cancelled',
    'marker',
    'page-closed',
    'session-closed',
  ]);
});

test('malformed, textless-page and over-budget PDFs refuse without returning partial instructions', async () => {
  for (const data of [
    Buffer.from('Not a PDF'),
    assignmentPdfFixture([PDF_INSTRUCTION_PAGES[0], '']),
    assignmentPdfFixture(Array(21).fill(PDF_INSTRUCTION_PAGES[0])),
    assignmentPdfFixture(Array(9).fill('text '.repeat(800))),
  ]) {
    const { read, events } = fixture(data);
    await assert.rejects(read(requested), {
      code: 'assignment-source-unreadable',
    });
    assert.equal(events.at(-1), 'session-closed');
  }
});

test('a PDF with native text around a full scanned page keeps complete review evidence', async () => {
  const [first, last] = PDF_INSTRUCTION_PAGES;
  const jpeg = await readAssignmentPhotoFixture();
  const secondScan = await readAssignmentSecondScanFixture();
  const pdf = assignmentScanPagesFixture([
    { text: first },
    { jpeg },
    { text: last },
    { jpeg: secondScan },
  ]);
  const { read, events } = fixture(pdf);
  let reader = read;
  const context = {
    signal: new AbortController().signal,
    readSource: (...args) => reader(...args),
    recognizeImage: ({ evidence }) => {
      assert.equal(evidence.fingerprint, inspected[3].fingerprint);
      return 'Log the final readings.';
    },
  };
  const input = { sourceUrl: requested };
  const {
    documents: [document],
  } = await inspectInWeb(
    (_, request) => inspectAssignmentSource(context, request),
    input
  );
  assert.equal(document.evidence.scope, REVIEWABLE_PDF_SCOPE);
  assert.equal(
    document.evidence.pdfSha256,
    createHash('sha256').update(pdf).digest('hex')
  );
  const inspected = document.pdfPages;
  assert.deepEqual(
    inspected.map(({ text, image }) => text ?? image?.type),
    [first, 'image/png', last, 'image/png']
  );
  assert.notEqual(inspected[1].fingerprint, inspected[3].fingerprint);
  const recognized = await inspectInWeb(
    (_, request) => inspectAssignmentSource(context, request),
    {
      ...input,
      recognize: inspected[3].fingerprint,
    }
  );
  assert.equal(
    recognized.documents[0].pdfPages[3].suggestion.text,
    'Log the final readings.'
  );
  assert.equal(recognized.documents[0].pdfPages[1].suggestion, undefined);
  await assert.rejects(resolveAssignmentSource(context, input), {
    code: 'assignment-image-review-required',
  });
  const reviewed = {
    url: requested,
    fingerprint: document.evidence.fingerprint,
    pages: [
      { page: 2, text: 'Measure moisture in three zones.' },
      { page: 4, text: 'Log the final readings.' },
    ],
  };
  for (const pages of [
    reviewed.pages.slice(0, 1),
    [{ ...reviewed.pages[0], page: 1 }, reviewed.pages[1]],
  ]) {
    await assert.rejects(
      resolveAssignmentSource(context, {
        ...input,
        sourceTranscriptions: [{ ...reviewed, pages }],
      }),
      { code: 'assignment-source-changed' }
    );
  }
  const accepted = { ...input, sourceTranscriptions: [reviewed] };
  const { source, evidence } = await resolveAssignmentSource(context, accepted);
  assert.equal(source.scope, REVIEWED_PDF_SCOPE);
  assert.equal(
    source.text,
    [first, reviewed.pages[0].text, last, reviewed.pages[1].text].join('\n\n')
  );
  assert.equal(evidence.pdfReview.pdfSha256, document.evidence.pdfSha256);
  await checkSavedAssignmentSource({
    source,
    draft: { sourceEvidence: evidence },
  });
  await assert.rejects(
    checkSavedAssignmentSource({
      source: { ...source, text: first },
      draft: { sourceEvidence: evidence },
    }),
    { code: 'assignment-source-changed' }
  );
  reader = fixture(
    Buffer.concat([pdf, Buffer.from('\n% Updated original file\n')])
  ).read;
  await assert.rejects(resolveAssignmentSource(context, accepted), {
    code: 'assignment-source-changed',
  });
  assert.equal(events.at(-1), 'session-closed');
});

test('a PDF scan exposes a complete bounded preview and retains the original PDF hash', async () => {
  const photo = await readAssignmentPhotoFixture();
  const data = assignmentScanFixture(photo);
  const { read, events } = fixture(data, { delayed: true });
  const source = await read(requested, { preview: true });
  assert.equal(source.requestedUrl, requested);
  assert.equal(source.url, resolved);
  assert.deepEqual(source.image, {
    type: 'image/png',
    sha256: createHash('sha256')
      .update(Buffer.from(source.preview, 'base64'))
      .digest('hex'),
    pdfSha256: createHash('sha256').update(data).digest('hex'),
    width: 420,
    height: 190,
  });
  assert.equal(
    await assignmentImagePreview(source.preview, source.image),
    source.preview
  );
  assert.equal(source.text, undefined);
  assert.ok(events.includes('download-cancelled'));
  assert.ok(events.includes('session-closed'));
  const { read: readBack } = fixture(data);
  const fresh = await readBack(requested);
  assert.deepEqual(fresh.image, source.image);
  assert.equal(fresh.preview, undefined);
});

const previewRows = ({ preview }) => {
  const png = Buffer.from(preview, 'base64');
  assert.equal(png.toString('ascii', 37, 41), 'IDAT');
  return inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)), {
    maxOutputLength: 4 * 1024 * 1024,
  });
};

test('a PDF scan with blank margins keeps the complete page and rotation', async () => {
  const photo = await readAssignmentPhotoFixture();
  const capture = (bytes) => fixture(bytes).read(requested, { preview: true });
  const original = previewRows(await capture(assignmentScanFixture(photo)));
  const margins = { pageBox: [5, 10, 455, 205], imageOrigin: [14, 13] };
  const orientations = [
    [0, 450, 195, (x, y) => [9 + x, 2 + y]],
    [90, 195, 450, (x, y) => [192 - y, 9 + x]],
    [180, 450, 195, (x, y) => [440 - x, 192 - y]],
    [270, 195, 450, (x, y) => [2 + y, 440 - x]],
  ];
  for (const [rotation, width, height, position] of orientations) {
    const pdf = assignmentScanFixture(photo, { ...margins, rotation });
    const source = await capture(pdf);
    assert.equal(source.image.width, width);
    assert.equal(source.image.height, height);
    assert.equal(
      source.image.pdfSha256,
      createHash('sha256').update(pdf).digest('hex')
    );
    const stride = 3 * width + 1;
    const expected = Buffer.alloc(stride * height, 255);
    for (let offset = 0; offset < expected.length; offset += stride) {
      expected[offset] = 0;
    }
    for (let y = 0; y < 190; y++) {
      for (let x = 0; x < 420; x++) {
        const start = y * (420 * 3 + 1) + 1 + x * 3;
        const [column, row] = position(x, y);
        expected.set(
          original.subarray(start, start + 3),
          row * stride + 1 + column * 3
        );
      }
    }
    assert.deepEqual(previewRows(source), expected);
  }
});

test('a one-bit grayscale PDF scan preserves pixel order and row padding', async () => {
  const data = Buffer.alloc(53 * 190, 0xff);
  data[0] = 0x7f;
  data[52] = 0xef;
  data[53] = 0xbf;
  const pdf = assignmentScanFixture(undefined, { monochrome: data });
  const { read, events } = fixture(pdf);
  const source = await read(requested, { preview: true });
  assert.equal(source.image.width, 420);
  assert.equal(source.image.height, 190);
  assert.equal(
    source.image.pdfSha256,
    createHash('sha256').update(pdf).digest('hex')
  );
  const rows = previewRows(source);
  const stride = 420 * 3 + 1;
  const expected = Buffer.alloc(stride * 190, 255);
  for (let offset = 0; offset < expected.length; offset += stride) {
    expected[offset] = 0;
  }
  for (const offset of [1, 1 + 419 * 3, stride + 1 + 3]) {
    expected.fill(0, offset, offset + 3);
  }
  assert.deepEqual(rows, expected);
  assert.equal(events.at(-1), 'session-closed');
});

test('a PDF scan with separate pages keeps every preview row in document order', async () => {
  const first = await readAssignmentPhotoFixture();
  const second = await readAssignmentSecondScanFixture();
  const data = assignmentScanPagesFixture([{ jpeg: first }, { jpeg: second }]);
  const { read, events } = fixture(data);
  const captured = await read(requested, { preview: true });
  assert.equal(captured.image.width, 420);
  assert.equal(captured.image.height, 380);
  assert.equal(
    captured.image.pdfSha256,
    createHash('sha256').update(data).digest('hex')
  );
  const captureSingle = (jpeg) =>
    fixture(assignmentScanFixture(jpeg)).read(requested, { preview: true });
  const firstRows = previewRows(await captureSingle(first));
  const secondRows = previewRows(await captureSingle(second));
  assert.notDeepEqual(firstRows, secondRows);
  assert.deepEqual(
    previewRows(captured),
    Buffer.concat([firstRows, secondRows])
  );
  assert.equal(events.at(-1), 'session-closed');
});

test('a PDF scan with an image soft mask composites each pixel on white', async () => {
  const photo = await readAssignmentPhotoFixture();
  const alpha = Buffer.alloc(420 * 190, 255);
  alpha[0] = 0;
  alpha[419] = 85;
  alpha[420] = 170;
  const original = previewRows(
    await fixture(assignmentScanFixture(photo)).read(requested, {
      preview: true,
    })
  );
  const pdf = assignmentScanFixture(photo, { alpha });
  const { read, events } = fixture(pdf);
  const source = await read(requested, { preview: true });
  assert.equal(source.image.width, 420);
  assert.equal(source.image.height, 190);
  assert.equal(
    source.image.pdfSha256,
    createHash('sha256').update(pdf).digest('hex')
  );
  const rowLength = 420 * 3 + 1;
  const expected = Buffer.from(original);
  for (const index of [0, 419, 420]) {
    const offset = Math.floor(index / 420) * rowLength + 1 + (index % 420) * 3;
    for (let channel = offset; channel < offset + 3; channel++) {
      expected[channel] =
        255 - ((255 - original[channel]) * alpha[index]) / 255;
    }
  }
  assert.deepEqual(previewRows(source), expected);
  assert.equal(events.at(-1), 'session-closed');
});

test('a PDF scan follows page rotation and retains every pixel in document order', async () => {
  const photo = await readAssignmentPhotoFixture();
  const capture = (bytes) => fixture(bytes).read(requested, { preview: true });
  const original = previewRows(await capture(assignmentScanFixture(photo)));
  const pdf = assignmentScanPagesFixture(
    [90, 180, 270].map((rotation) => ({ jpeg: photo, rotation }))
  );
  const source = await capture(pdf);
  assert.equal(source.image.width, 420);
  assert.equal(source.image.height, 1030);
  assert.equal(
    source.image.pdfSha256,
    createHash('sha256').update(pdf).digest('hex')
  );
  const stride = 3 * 420 + 1;
  const expected = Buffer.alloc(stride * 1030, 255);
  for (let offset = 0; offset < expected.length; offset += stride) {
    expected[offset] = 0;
  }
  for (let y = 0; y < 190; y++) {
    for (let x = 0; x < 420; x++) {
      const start = y * stride + 1 + x * 3;
      const pixel = original.subarray(start, start + 3);
      expected.set(pixel, x * stride + 1 + (189 - y) * 3);
      expected.set(pixel, (609 - y) * stride + 1 + (419 - x) * 3);
      expected.set(pixel, (1029 - x) * stride + 1 + y * 3);
    }
  }
  assert.deepEqual(previewRows(source), expected);
});

test('an incomplete PDF scan never falls back to a partial image preview', async () => {
  const photo = await readAssignmentPhotoFixture();
  for (const data of [
    assignmentScanFixture(photo, { drawing: '0 0 110 110 re f' }),
    assignmentScanFixture(photo, { width: 419 }),
    assignmentScanFixture(photo, { imageOrigin: [-1, 0] }),
    assignmentScanFixture(photo, {
      imageOrigin: [0.5, 0],
      pageBox: [0, 0, 421, 190],
    }),
    assignmentScanFixture(photo, { pageBox: [0, 0, 4097, 190] }),
    assignmentScanFixture(photo, { annotation: true }),
    assignmentScanPagesFixture([
      { jpeg: photo },
      { jpeg: photo, rotation: 90, annotation: true },
    ]),
    assignmentScanPagesFixture(
      Array.from({ length: 13 }, () => ({ jpeg: photo }))
    ),
  ]) {
    const { read, events } = fixture(data);
    await assert.rejects(read(requested, { preview: true }), {
      code: 'assignment-source-unreadable',
    });
    assert.equal(events.at(-1), 'session-closed');
  }
});

test('a PDF response without success evidence never opens a fetch page', async () => {
  const { read, events } = fixture(assignmentPdfFixture(), { status: 206 });
  await assert.rejects(read(requested), {
    code: 'assignment-source-unavailable',
  });
  assert.deepEqual(events, ['download-cancelled', 'session-closed']);
});

test('owned plain and Markdown attachments preserve UTF-8 text with distinct provenance', async () => {
  const text =
    '# Triển khai\n\nTreat <code> and [example](/example) as literal.';
  for (const [type, delayed] of [
    ['text/plain', false],
    ['text/markdown', true],
  ]) {
    const { read, events } = fixture(Buffer.from(text), { type, delayed });
    const source = await read(requested);
    assert.equal(source.requestedUrl, requested);
    assert.equal(source.url, resolved);
    assert.equal(source.text, text);
    assert.equal(source.scope, 'downloaded-document-text');
    const { evidence } = await assignmentSourceReceipt(source, requested);
    const inline = await assignmentSourceReceipt(
      { ...source, scope: 'visible-document-text' },
      requested
    );
    assert.notEqual(evidence.fingerprint, inline.evidence.fingerprint);
    assert.equal(Object.hasOwn(evidence, 'text'), false);
    assert.deepEqual(events, [
      'download-cancelled',
      'marker',
      'page-closed',
      'session-closed',
    ]);
  }
});

test('a successfully navigated attachment retains attachment provenance when displayed', async () => {
  const text =
    '# Attachment displayed in the browser\n\nRead these instructions.';
  const { read, events } = fixture(Buffer.from(text), {
    displayed: true,
    type: 'text/markdown',
  });
  const source = await read(requested);
  assert.equal(source.text, text);
  assert.equal(source.scope, 'downloaded-document-text');
  assert.deepEqual(events, ['marker', 'page-closed', 'session-closed']);
});

test('invalid encoding, control bytes and oversized attachment text refuse before review', async () => {
  for (const data of [
    Buffer.from([255, 254]),
    Buffer.from('Incomplete\0instruction'),
    Buffer.from('اب'.repeat(15001)),
  ]) {
    const { read, events } = fixture(data, { type: 'text/plain' });
    await assert.rejects(read(requested), {
      code: 'assignment-source-unreadable',
    });
    assert.equal(events.at(-1), 'session-closed');
  }
});
