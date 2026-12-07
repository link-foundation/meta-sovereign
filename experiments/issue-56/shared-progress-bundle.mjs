import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';

const baseline = execFileSync(
  'git',
  ['show', 'a8f00c6f:js/src/web/app.min.js'],
  {
    maxBuffer: 12_000_000,
  }
);
const app = await readFile('js/src/web/app.min.js');
const measure = (code) => ({ bytes: code.length, gzip: gzipSync(code).length });
console.log(
  JSON.stringify({ baseline: measure(baseline), shared: measure(app) })
);

const publicImport = `import { CONTROL_KIND_SPECS } from '@link-foundation/ui-components/controls';
globalThis.progressKind = CONTROL_KIND_SPECS.progress;`;
// For measurement only. This file is outside the package's public exports.
const isolatedImport = `import { PROGRESS_KIND } from './node_modules/@link-foundation/ui-components/src/controls/progress.js';
globalThis.progressKind = PROGRESS_KIND;`;
for (const [entry, contents] of [
  ['public', publicImport],
  ['isolated', isolatedImport],
]) {
  const { outputFiles, metafile } = await build({
    stdin: { contents, resolveDir: process.cwd() },
    bundle: true,
    format: 'esm',
    external: ['doublets-web'],
    minify: true,
    metafile: true,
    write: false,
  });
  const output = Object.values(metafile.outputs)[0];
  const includes = (name) =>
    Object.entries(output.inputs).some(
      ([path, data]) => path.endsWith(name) && data.bytesInOutput > 0
    );
  console.log(
    JSON.stringify({
      entry,
      ...measure(outputFiles[0].contents),
      checkbox: includes('/checkbox.js'),
      combobox: includes('/combobox.js'),
    })
  );
}
