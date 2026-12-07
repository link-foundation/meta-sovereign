import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { inspectAssignmentImage } from '../../js/src/assignments/source-image.js';

const [dependencyRoot, fixturePath, expectedText = 'PostgreSQL (Postgres)'] =
  process.argv.slice(2);
assert.ok(
  dependencyRoot && fixturePath,
  'Pass the isolated dependency directory and a fixture image'
);
assert.ok(
  (await stat(fixturePath)).size <= 512 * 1024,
  'Fixture exceeds the byte limit'
);
const bytes = await readFile(fixturePath);
const types = {
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};
const { width, height } = await inspectAssignmentImage(
  bytes,
  types[extname(fixturePath)]
);
assert.ok(
  width > 0 && height > 0 && width * height <= 1_000_000,
  'Fixture exceeds the pixel limit'
);

const require = createRequire(join(resolve(dependencyRoot), 'package.json'));
const { createWorker } = require('tesseract.js');
const { langPath } = require('@tesseract.js-data/eng');
const model = join(langPath, '..', '4.0.0_best_int');
assert.ok((await stat(join(model, 'eng.traineddata.gz'))).isFile());
const started = performance.now();
const worker = await createWorker('eng', 1, {
  langPath: model,
  cacheMethod: 'none',
});
try {
  const { data } = await worker.recognize(bytes);
  const matchedText = data.text.replace(/\s+/gu, ' ').includes(expectedText);
  console.log(
    JSON.stringify({
      width,
      height,
      confidence: data.confidence,
      characters: data.text.trim().length,
      matchedText,
      elapsedMs: Math.round(performance.now() - started),
    })
  );
  assert.ok(matchedText, 'Expected text missing from the recognition result');
} finally {
  await worker.terminate();
}
