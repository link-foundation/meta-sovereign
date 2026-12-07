import { once } from 'node:events';
import { makeBrowserCommander } from 'browser-commander';
import { chromium } from 'playwright';
import { startServer } from '../../js/src/server/index.js';
import { createMemoryStore } from '../../js/src/storage/universal.js';
import { assignmentPublisherFixture } from './assignment-publisher-fixture.mjs';
import { importAssignmentChat } from './assignment-chat-vacancy-fixture.mjs';
import { captureNativeAssignmentChat } from './assignment-native-chat-fixture.mjs';
import { vacancySnapshot } from './assignment-vacancy-fixture.mjs';
import {
  assignmentSourceBrowserFixture,
  withAssignmentSourceModel,
} from './assignment-source-fixture.mjs';
import { seedAssignmentAnswers } from './forms-assignment-fixture.mjs';
import { seedFormAnswers } from './forms-plan-fixture.mjs';
import { startFormsFixture } from './forms-reader-fixture.mjs';
import {
  assignmentDocxImageFixture,
  defaultWordPictureSection,
} from './assignment-docx-fixture.mjs';
import {
  assignmentImageText,
  assignmentSecondScanText,
  readAssignmentImageFixture,
  readAssignmentPhotoFixture,
  readAssignmentSecondScanFixture,
} from './assignment-image-fixture.mjs';
import {
  assignmentScanFixture,
  assignmentScanPagesFixture,
  readAssignmentMultiPageScanFixture,
} from './assignment-pdf-fixture.mjs';
import { captureAssignmentMonochrome } from './assignment-monochrome-fixture.mjs';

const store = createMemoryStore();
await seedFormAnswers(store);
await seedAssignmentAnswers(store);
const publication = await assignmentPublisherFixture();
const fixture = await startFormsFixture();
const chat = process.env.FORMS_ASSIGNMENT_CHAT_ONLY === '1';
const graph = process.env.FORMS_ASSIGNMENT_GRAPH_ONLY === '1';
const pdfLinks = process.env.FORMS_ASSIGNMENT_PDF_LINKS_ONLY === '1';
const wordImage = process.env.FORMS_ASSIGNMENT_WORD_IMAGE_ONLY === '1';
const scanPages = process.env.FORMS_ASSIGNMENT_SCAN_PAGES_ONLY === '1';
const monochrome = process.env.FORMS_ASSIGNMENT_MONOCHROME_ONLY === '1';
const softMask = process.env.FORMS_ASSIGNMENT_SOFT_MASK_ONLY === '1';
const rotatedScan = process.env.FORMS_ASSIGNMENT_ROTATED_SCAN_ONLY === '1';
const scanMargins = process.env.FORMS_ASSIGNMENT_SCAN_MARGINS_ONLY === '1';
const mixedPdf = process.env.FORMS_ASSIGNMENT_MIXED_PDF_ONLY === '1';
const mixedPdfText = 'Use the inventory figures from both scanned pages.';
const scanFixture =
  scanPages || monochrome || softMask || rotatedScan || scanMargins || mixedPdf;
const chatFormUrl = new URL('/assignment-chat-link', fixture.url).href;
const vacancyReads = [];
const owned = [];
const sources = [];
let browser;
let server;
let nativeCapture;
try {
  if (mixedPdf) {
    fixture.setAssignmentImage(
      assignmentScanPagesFixture([
        { jpeg: await readAssignmentPhotoFixture() },
        { text: mixedPdfText },
        { jpeg: await readAssignmentSecondScanFixture() },
      ]),
      '/scan-instructions.pdf'
    );
  }
  if (scanPages) {
    fixture.setAssignmentImage(
      await readAssignmentMultiPageScanFixture(),
      '/scan-instructions.pdf'
    );
  }
  if (wordImage) {
    fixture.setAssignmentImage(
      assignmentDocxImageFixture(await readAssignmentImageFixture(), {
        transform: (body) => body + defaultWordPictureSection,
      }),
      '/word-image-instructions.docx'
    );
  }
  browser = await chromium.launch({
    executablePath: process.env.E2E_EXECUTABLE_PATH,
  });
  if (monochrome) {
    fixture.setAssignmentImage(
      assignmentScanFixture(undefined, {
        monochrome: await captureAssignmentMonochrome(browser),
      }),
      '/scan-instructions.pdf'
    );
  }
  if (softMask) {
    const alpha = Buffer.alloc(420 * 190, 255);
    alpha.fill(128, 0, 420 * 20);
    fixture.setAssignmentImage(
      assignmentScanFixture(await readAssignmentPhotoFixture(), { alpha }),
      '/scan-instructions.pdf'
    );
  }
  if (rotatedScan) {
    fixture.setAssignmentImage(
      assignmentScanFixture(await readAssignmentPhotoFixture(), {
        rotation: 90,
      }),
      '/scan-instructions.pdf'
    );
  }
  if (scanMargins) {
    fixture.setAssignmentImage(
      assignmentScanFixture(await readAssignmentPhotoFixture(), {
        pageBox: [0, 0, 460, 230],
        imageOrigin: [20, 20],
      }),
      '/scan-instructions.pdf'
    );
  }
  if (chat) {
    if (process.env.FORMS_ASSIGNMENT_NATIVE_CHAT === '1') {
      nativeCapture = await captureNativeAssignmentChat(
        browser,
        store,
        chatFormUrl,
        { nested: true }
      );
    } else {
      await importAssignmentChat(store, chatFormUrl);
    }
  }
  server = await startServer({
    store,
    port: 0,
    localUi: true,
    log: null,
    enableSync: false,
    enableHandlers: false,
    automations: { scheduler: false },
    answerModel: {
      draft: withAssignmentSourceModel(publication.modelRunner),
      stop: async () => {},
    },
    forms: {
      availability: async () => ({
        available: true,
        missing: [],
        reason: null,
      }),
      assignmentGithub: publication.github,
      ...(chat && {
        readAssignmentVacancy: async (url) => {
          vacancyReads.push(url);
          return vacancySnapshot;
        },
      }),
      readAssignmentSource: assignmentSourceBrowserFixture({
        store,
        browser: () => browser,
        records: sources,
      }),
      openSession: async () => {
        const context = await browser.newContext();
        const page = await context.newPage();
        const commander = makeBrowserCommander({
          page,
          enableNetworkTracking: false,
          enableNavigationManager: false,
          enableDialogManager: false,
        });
        const record = { value: null, closed: false };
        owned.push(record);
        return {
          page,
          commander,
          policy: { headless: true },
          close: async () => {
            record.value = await page.evaluate(
              () =>
                globalThis.document.querySelector('[name="english"]')?.value ??
                null
            );
            await commander.destroy();
            await context.close();
            record.closed = true;
          },
        };
      },
    },
  });
  const url = new URL(`http://127.0.0.1:${server.port}/`);
  const source = scanFixture
    ? 'scan'
    : [
        'pdf-links',
        'pdf',
        'markdown',
        'attachment',
        'docx-links',
        'docx',
        'word-image',
        'image',
        'russian-image',
        'photo',
        'webp',
        'gif',
        'scan',
      ].find(
        (format) =>
          process.env[
            `FORMS_ASSIGNMENT_${format.toUpperCase().replaceAll('-', '_')}_ONLY`
          ] === '1'
      );
  url.searchParams.set(
    'fixture',
    chat
      ? chatFormUrl
      : new URL(
          `/assignment-linked${graph ? '-graph' : source ? `-${source}` : ''}`,
          fixture.url
        )
  );
  if (source) {
    url.searchParams.set('source', source);
  }
  if (softMask) {
    url.searchParams.set('soft-mask', '1');
  }
  if (rotatedScan) {
    url.searchParams.set('rotated-scan', '1');
  }
  if (scanMargins) {
    url.searchParams.set('scan-margins', '1');
  }
  console.log(JSON.stringify({ url }));
  process.stdin.resume();
  await once(process.stdin, 'data');
} finally {
  process.stdin.pause();
  await server?.close();
  await browser?.close();
  await fixture.close();
  console.log(
    JSON.stringify({
      forms: owned,
      sources: sources.map(({ closed }) => closed),
      modelCalls: publication.state.modelCalls.length,
      ...(mixedPdf && {
        modelReceivedOrderedPages: publication.state.modelCalls.some(
          ({ prompt }) =>
            JSON.parse(prompt).linkedInstructions?.text ===
            [assignmentImageText, mixedPdfText, assignmentSecondScanText].join(
              '\n\n'
            )
        ),
      }),
      ...(chat && { vacancyReads }),
      ...(graph && {
        sourceRequests: fixture.requests
          .map(({ url }) => url)
          .filter((url) => url.startsWith('/graph-')),
      }),
      ...(pdfLinks && {
        sourceRequests: fixture.requests
          .map(({ url }) => url)
          .filter((url) => /^\/(?:pdf-|graph-)/u.test(url)),
      }),
      ...(nativeCapture && { nativeCapture }),
      externalWrites: Boolean(
        publication.state.repository || publication.state.issues.length
      ),
      submissions: fixture.submits,
    })
  );
}
