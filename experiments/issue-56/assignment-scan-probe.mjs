import { getDocument, OPS } from 'pdfjs-serverless';
import {
  Worker,
  isMainThread,
  parentPort,
  workerData,
} from 'node:worker_threads';
import { readAssignmentPhotoFixture } from './assignment-image-fixture.mjs';

import { assignmentScanFixture } from './assignment-pdf-fixture.mjs';

if (isMainThread) {
  const worker = new Worker(new URL(import.meta.url), {
    resourceLimits: { maxOldGenerationSizeMb: 64, stackSizeMb: 2 },
    workerData: { softMask: process.argv.includes('--soft-mask') },
  });
  const timer = setTimeout(() => {
    console.error('Scanned PDF probe exceeded its 10-second budget');
    process.exitCode = 1;
    void worker.terminate();
  }, 10_000);
  worker.on('message', (result) => console.log(JSON.stringify(result)));
  worker.on('exit', () => clearTimeout(timer));
} else {
  const alpha = workerData.softMask ? Buffer.alloc(420 * 190, 128) : undefined;
  const data = new Uint8Array(
    assignmentScanFixture(await readAssignmentPhotoFixture(), { alpha })
  );
  const loading = getDocument({
    data,
    maxImageSize: 420 * 190,
    stopAtErrors: true,
    useSystemFonts: false,
    disableFontFace: true,
    useWorkerFetch: false,
    useWasm: false,
    verbosity: 0,
  });
  try {
    const doc = await loading.promise;
    const page = await doc.getPage(1);
    const text = await page.getTextContent();
    const { fnArray, argsArray } = await page.getOperatorList();
    const names = new Map(
      Object.entries(OPS).map(([name, value]) => [value, name])
    );
    const imageIndex = fnArray.indexOf(OPS.paintImageXObject);
    const image = page.objs.get(argsArray[imageIndex][0]);
    parentPort.postMessage({
      pages: doc.numPages,
      annotations: (await page.getAnnotations()).length,
      pageBox: page.view,
      rotation: page.rotate,
      textItems: text.items.length,
      operators: fnArray.map((op, index) => [names.get(op), argsArray[index]]),
      image: {
        width: image.width,
        height: image.height,
        bytes: image.data?.length,
        kind: image.kind,
      },
    });
  } finally {
    await loading.destroy();
    parentPort.close();
  }
}
