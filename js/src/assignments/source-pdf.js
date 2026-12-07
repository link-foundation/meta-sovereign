import { Worker } from 'node:worker_threads';
import { assignmentFailure } from './validation.js';

const unreadablePdf = () =>
  assignmentFailure(
    'source-unreadable',
    'The complete PDF text could not be read.'
  );

export const parseAssignmentPdf = async (data, signal, url) => {
  signal.throwIfAborted();
  const worker = new Worker(
    new URL('./source-pdf-worker.js', import.meta.url),
    {
      workerData: { data, url },
      transferList: [data.buffer],
      resourceLimits: { maxOldGenerationSizeMb: 64, stackSizeMb: 2 },
    }
  );
  let abort;
  const timer = globalThis.AbortSignal.timeout(10000);
  const stop = globalThis.AbortSignal.any([signal, timer]);
  try {
    return await new Promise((resolve, reject) => {
      abort = () => reject(stop.reason);
      stop.addEventListener('abort', abort, { once: true });
      worker.once('message', resolve);
      worker.once('error', reject);
      worker.once('exit', () => reject(unreadablePdf()));
    });
  } finally {
    stop.removeEventListener('abort', abort);
    await worker.terminate();
  }
};
