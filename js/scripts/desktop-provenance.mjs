import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const {
  BUILD_NAME,
  BUILD_RUNNER,
  BUILD_REF,
  RUNNER_OS,
  RUNNER_ARCH,
  META_SOVEREIGN_ELECTRON_VERSION,
  MAC_SIGNING,
} = process.env;
if (!/^[a-z0-9][a-z0-9-]*$/u.test(BUILD_NAME ?? '')) {
  throw new Error('Desktop provenance requires a valid BUILD_NAME.');
}
const { version: builderVersion } = JSON.parse(
  await readFile('node_modules/electron-builder/package.json', 'utf8')
);
const release = 'dist/desktop/release';
const files = (await readdir(release, { withFileTypes: true }))
  .filter(
    (entry) =>
      entry.isFile() &&
      !entry.name.endsWith('.blockmap') &&
      /^(?:meta-sovereign-desktop-|latest.*\.yml$)/u.test(entry.name)
  )
  .map(({ name }) => name)
  .sort();
const installers = files.filter((name) =>
  name.startsWith('meta-sovereign-desktop-')
);
if (!installers.length) {
  throw new Error(`No desktop installers found in ${release}.`);
}
const checksums = [];
for (const name of installers) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(join(release, name))) {
    hash.update(chunk);
  }
  checksums.push(`${hash.digest('hex')}  ${name}`);
}
const provenance = [
  `## ${BUILD_NAME}`,
  `runner: ${BUILD_RUNNER} (${RUNNER_OS} ${RUNNER_ARCH})`,
  `commit: ${BUILD_REF}`,
  `electron: ${META_SOVEREIGN_ELECTRON_VERSION}`,
  `electron-builder: ${builderVersion}`,
  `node: ${process.version}`,
  ...(MAC_SIGNING ? [`macos-signing: ${MAC_SIGNING}`] : []),
  'files:',
  ...files.map((name) => `  - ${name}`),
].join('\n');
await writeFile(
  join(release, `SHA256SUMS-${BUILD_NAME}.txt`),
  `${checksums.join('\n')}\n`
);
await writeFile(
  join(release, `provenance-${BUILD_NAME}.txt`),
  `${provenance}\n`
);
console.log(provenance);
