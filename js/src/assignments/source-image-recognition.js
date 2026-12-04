import { Worker } from 'node:worker_threads';
import { assignmentFailure } from './validation.js';
import {
  ASSIGNMENT_RECOGNITION_LANGUAGES,
  DEFAULT_ASSIGNMENT_RECOGNITION_LANGUAGE,
} from './source-image.js';

let active = false;
const unavailable = () =>
  assignmentFailure(
    'image-recognition-unavailable',
    'Local text recognition is unavailable. Enter the transcription yourself.'
  );

// The service has already validated the preview's exact bytes and dimensions.
export const recognizeAssignmentImage = async (
  { evidence, preview },
  signal,
  language = DEFAULT_ASSIGNMENT_RECOGNITION_LANGUAGE
) => {
  signal.throwIfAborted();
  if (!ASSIGNMENT_RECOGNITION_LANGUAGES.includes(language)) {
    throw unavailable();
  }
  const { width, height } = evidence.image;
  if (width * height > 1_000_000) {
    throw assignmentFailure(
      'image-recognition-too-large',
      'The image exceeds the text recognition size limit. Enter the transcription yourself.'
    );
  }
  if (active) {
    throw assignmentFailure('busy', 'Another assignment operation is active.');
  }
  active = true;
  let worker;
  let abort;
  const stop = globalThis.AbortSignal.any([
    signal,
    globalThis.AbortSignal.timeout(15000),
  ]);
  try {
    try {
      worker = new Worker(
        new URL('./source-image-recognition-worker.js', import.meta.url),
        {
          workerData: { language, preview },
          resourceLimits: { maxOldGenerationSizeMb: 64, stackSizeMb: 2 },
        }
      );
    } catch {
      throw unavailable();
    }
    const text = await new Promise((resolve, reject) => {
      abort = () => reject(signal.aborted ? signal.reason : unavailable());
      stop.addEventListener('abort', abort, { once: true });
      worker.once('message', resolve);
      worker.once('error', () => reject(unavailable()));
      worker.once('exit', () => reject(unavailable()));
    });
    if (typeof text !== 'string' || text.length > 30000) {
      throw unavailable();
    }
    return text
      .replace(/\p{Cc}/gu, (character) =>
        /[\n\r\t]/u.test(character) ? character : ' '
      )
      .trim();
  } finally {
    stop.removeEventListener('abort', abort);
    try {
      await worker?.terminate();
    } finally {
      active = false;
    }
  }
};
