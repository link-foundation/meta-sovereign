import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { recognizeAssignmentImage } from '../../js/src/assignments/source-image-recognition.js';
import { inspectAssignmentImage } from '../../js/src/assignments/source-image.js';
import {
  readAssignmentGifFixture,
  readAssignmentImageFixture,
  readAssignmentPhotoFixture,
  readAssignmentWebpFixture,
} from './assignment-image-fixture.mjs';

const signal = new AbortController().signal;
for (const [type, read] of [
  ['image/png', readAssignmentImageFixture],
  ['image/jpeg', readAssignmentPhotoFixture],
  ['image/webp', readAssignmentWebpFixture],
  ['image/gif', readAssignmentGifFixture],
]) {
  const bytes = await read();
  const image = await inspectAssignmentImage(bytes, type);
  const document = { evidence: { image }, preview: bytes.toString('base64') };
  const start = performance.now();
  const text = await recognizeAssignmentImage(document, signal);
  assert.match(text, /Assess the warehouse inventory process\./u);
  console.log(
    JSON.stringify({
      type,
      characters: text.length,
      elapsedMs: Math.round(performance.now() - start),
    })
  );
}

await assert.rejects(
  recognizeAssignmentImage(
    { evidence: { image: { width: 1001, height: 1000 } } },
    signal
  ),
  { code: 'assignment-image-recognition-too-large' }
);
const bytes = await readAssignmentImageFixture();
const image = await inspectAssignmentImage(bytes);
const document = { evidence: { image }, preview: bytes.toString('base64') };
const controller = new AbortController();
const recognition = recognizeAssignmentImage(document, controller.signal);
await assert.rejects(recognizeAssignmentImage(document, signal), {
  code: 'assignment-busy',
});
controller.abort();
await assert.rejects(recognition, { name: 'AbortError' });
assert.match(await recognizeAssignmentImage(document, signal), /warehouse/u);
console.log(
  JSON.stringify({
    oversizedRefused: true,
    concurrentRefused: true,
    stopped: true,
    restarted: true,
  })
);
