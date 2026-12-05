import { parentPort, workerData } from 'node:worker_threads';
import { createHash } from 'node:crypto';
import { getDocument } from 'pdfjs-serverless';
import { assignmentSectionPatterns } from '../forms/assignment-recognition.js';
import { MAX_ASSIGNMENT_INSTRUCTION_LINKS } from './source-links.js';
import { assignmentSourceUrl, MAX_ASSIGNMENT_PDF_PAGES } from './validation.js';
import {
  MAX_SCAN_BYTES,
  MAX_SCAN_DIMENSION,
  MAX_SCAN_PIXELS,
  readScannedPdfPage,
  scannedPdfPreview,
} from './source-pdf-scan.js';

const MAX_TEXT_LENGTH = 30000;
const MAX_TEXT_ITEMS = 5000;
const instructions = new RegExp(assignmentSectionPatterns.instructions, 'iu');
// PDF annotation flags Invisible, Hidden and NoView.
const HIDDEN_ANNOTATION_FLAGS = 1 | 2 | 32;

const readPageText = async (page, budget) => {
  const reader = page.streamTextContent().getReader();
  let text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        return text.trim();
      }
      for (const item of value.items) {
        const part = item.str + (item.hasEOL ? '\n' : '');
        budget.items -= 1;
        budget.characters -= part.length;
        if (budget.items < 0 || budget.characters < 0) {
          return null;
        }
        text += part;
      }
    }
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }
};

const readPageLinks = async (page, documentUrl, links) => {
  for (const annotation of await page.getAnnotations({ intent: 'display' })) {
    const { annotationFlags, overlaidText, subtype, url } = annotation;
    const label = overlaidText?.replace(/\s+/gu, ' ').trim();
    if (
      subtype !== 'Link' ||
      (annotationFlags & HIDDEN_ANNOTATION_FLAGS) !== 0 ||
      !url ||
      !label ||
      !instructions.test(label)
    ) {
      continue;
    }
    let target;
    try {
      target = assignmentSourceUrl(url);
    } catch {
      continue;
    }
    if (target !== documentUrl) {
      links.set(target, { label: label.slice(0, 500), url: target });
    }
    if (links.size > MAX_ASSIGNMENT_INSTRUCTION_LINKS) {
      return false;
    }
  }
  return true;
};

const mixedPdfPreview = (pages, pdfSha256, links) => {
  let totalBytes = 0;
  const parts = [];
  for (const { text, scan } of pages) {
    if (!scan) {
      parts.push({ text });
      continue;
    }
    const bytes = scannedPdfPreview([scan], scan);
    if (!bytes || (totalBytes += bytes.length) > MAX_SCAN_BYTES) {
      return null;
    }
    parts.push({ bytes });
  }
  return { parts, pdfSha256, instructionLinks: [...links.values()] };
};

const readDocument = async ({ data, url }) => {
  const pdfSha256 = createHash('sha256').update(data).digest('hex');
  const loading = getDocument({
    data,
    docBaseUrl: url,
    maxImageSize: MAX_SCAN_PIXELS,
    stopAtErrors: true,
    useSystemFonts: false,
    disableFontFace: true,
    useWorkerFetch: false,
    useWasm: false,
    isEvalSupported: false,
    verbosity: 0,
  });
  try {
    const doc = await loading.promise;
    if (!doc.numPages || doc.numPages > MAX_ASSIGNMENT_PDF_PAGES) {
      return null;
    }
    const pages = [];
    const scans = [];
    const links = new Map();
    const layout = { width: 0, height: 0 };
    const budget = {
      items: MAX_TEXT_ITEMS,
      characters: MAX_TEXT_LENGTH - 2 * (doc.numPages - 1),
    };
    for (let index = 1; index <= doc.numPages; index++) {
      const page = await doc.getPage(index);
      const text = await readPageText(page, budget);
      if (text === null) {
        return null;
      }
      if (text) {
        if (!(await readPageLinks(page, url, links))) {
          return null;
        }
        pages.push({ text });
      } else {
        const scan = await readScannedPdfPage(doc, page);
        if (!scan) {
          return null;
        }
        layout.width = Math.max(layout.width, scan.width);
        layout.height += scan.height;
        if (
          layout.height > MAX_SCAN_DIMENSION ||
          layout.width * layout.height > MAX_SCAN_PIXELS
        ) {
          return null;
        }
        scans.push(scan);
        pages.push({ scan });
      }
      page.cleanup();
    }
    if (scans.length && scans.length < pages.length) {
      return mixedPdfPreview(pages, pdfSha256, links);
    }
    if (scans.length) {
      const bytes = scannedPdfPreview(scans, layout);
      return bytes && { bytes, pdfSha256 };
    }
    return {
      text: pages.map(({ text }) => text).join('\n\n'),
      ...(links.size && { instructionLinks: [...links.values()] }),
    };
  } finally {
    await loading.destroy();
  }
};

try {
  parentPort.postMessage(await readDocument(workerData));
} catch {
  parentPort.postMessage(null);
} finally {
  parentPort.close?.();
}
