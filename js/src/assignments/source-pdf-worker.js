import { parentPort, workerData } from 'node:worker_threads';
import { createHash } from 'node:crypto';
import { getDocument } from 'pdfjs-serverless';
import {
  MAX_SCAN_DIMENSION,
  MAX_SCAN_PIXELS,
  readScannedPdfPage,
  scannedPdfPreview,
} from './source-pdf-scan.js';

const MAX_PAGES = 20;
const MAX_TEXT_LENGTH = 30000;
const MAX_TEXT_ITEMS = 5000;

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

const readDocument = async (data) => {
  const pdfSha256 = createHash('sha256').update(data).digest('hex');
  const loading = getDocument({
    data,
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
    if (!doc.numPages || doc.numPages > MAX_PAGES) {
      return null;
    }
    const pages = [];
    const scans = [];
    const layout = { width: 0, height: 0 };
    const budget = {
      items: MAX_TEXT_ITEMS,
      characters: MAX_TEXT_LENGTH - 2 * (doc.numPages - 1),
    };
    for (let index = 1; index <= doc.numPages; index++) {
      const page = await doc.getPage(index);
      const text = await readPageText(page, budget);
      if (text === null || (text && scans.length) || (!text && pages.length)) {
        return null;
      }
      if (text) {
        pages.push(text);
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
      }
      page.cleanup();
    }
    if (scans.length) {
      const bytes = scannedPdfPreview(scans, layout);
      return bytes && { bytes, pdfSha256 };
    }
    return pages.join('\n\n');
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
