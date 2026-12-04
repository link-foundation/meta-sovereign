import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { inflateSync } from 'node:zlib';
import { createAssignmentSourceReader } from '../src/assignments/source-reader.js';
import {
  assignmentSourceReceipt,
  inspectAssignmentSource,
  resolveAssignmentSource,
} from '../src/assignments/source.js';
import { assignmentImagePreview } from '../src/assignments/source-image.js';
import { zipOf } from './helpers/zip-fixture.js';
import {
  assignmentDocxFixture,
  assignmentDocxLinkFixture,
  DOCX_INSTRUCTIONS,
  DOCX_LINK_LABEL,
  DOCX_TYPE,
} from '../../experiments/issue-56/assignment-docx-fixture.mjs';
import {
  assignmentPdfFixture,
  assignmentScanFixture,
  assignmentScanPagesFixture,
  PDF_INSTRUCTION_PAGES,
} from '../../experiments/issue-56/assignment-pdf-fixture.mjs';
import {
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

test('an incomplete PDF scan never falls back to a partial image preview', async () => {
  const photo = await readAssignmentPhotoFixture();
  for (const data of [
    assignmentScanFixture(photo, { drawing: '0 0 110 110 re f' }),
    assignmentScanFixture(photo, { width: 419 }),
    assignmentScanFixture(photo, { rotation: 90 }),
    assignmentScanFixture(photo, { annotation: true }),
    assignmentScanPagesFixture([
      { jpeg: photo },
      { jpeg: photo, rotation: 90 },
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
