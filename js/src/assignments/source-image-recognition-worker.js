import { access } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { parentPort, workerData } from 'node:worker_threads';

const recognize = async () => {
  const require = createRequire(import.meta.url);
  const { createWorker } = require('tesseract.js');
  const { language, preview } = workerData;
  const { langPath } =
    language === 'rus'
      ? require('@tesseract.js-data/rus')
      : require('@tesseract.js-data/eng');
  const modelPath = join(langPath, '..', '4.0.0_best_int');
  await access(join(modelPath, `${language}.traineddata.gz`));
  // Use only the bundled WASM and local language data, with no disk cache.
  const worker = await createWorker(language, 1, {
    langPath: modelPath,
    cacheMethod: 'none',
    errorHandler: () => parentPort.postMessage(null),
  });
  try {
    const { data } = await worker.recognize(Buffer.from(preview, 'base64'));
    return typeof data.text === 'string' && data.text.length <= 30000
      ? data.text
      : null;
  } finally {
    await worker.terminate();
  }
};

parentPort.postMessage(await recognize().catch(() => null));
