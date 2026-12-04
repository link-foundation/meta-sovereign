import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';

const [dependencyRoot, fixturePath] = process.argv.slice(2);
assert.ok(
  dependencyRoot && fixturePath,
  'Pass the isolated dependency directory and a fixture PNG'
);
assert.ok(
  (await stat(fixturePath)).size <= 512 * 1024,
  'Fixture exceeds the byte limit'
);
const bytes = await readFile(fixturePath);
assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
assert.equal(bytes.toString('ascii', 12, 16), 'IHDR');
const width = bytes.readUInt32BE(16);
const height = bytes.readUInt32BE(20);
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
  console.log(
    JSON.stringify({
      width,
      height,
      confidence: data.confidence,
      characters: data.text.trim().length,
      matchedWorkplace: /PostgreSQL\s*\(Postgres\)/i.test(data.text),
      elapsedMs: Math.round(performance.now() - started),
    })
  );
  assert.match(data.text, /PostgreSQL\s*\(Postgres\)/i);
} finally {
  await worker.terminate();
}
