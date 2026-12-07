import assert from 'node:assert/strict';
import { access, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { withNativeNsisToolset } from '../../js/scripts/windows-nsis-toolset.mjs';

const bundle = process.argv[2];
assert.ok(
  bundle,
  'Pass the directory of the extracted electron-builder NSIS bundle.'
);
const builderEntry = import.meta.resolve('electron-builder');
const builder = createRequire(builderEntry);
const yargs = builder('yargs/yargs');
const { configureBuildCommand, normalizeOptions } = await import(
  new URL('./builder.js', builderEntry)
);
const appBuilder = pathToFileURL(builder.resolve('app-builder-lib'));
const { getMakeNsisPath, getNsisElevatePath, getNsisPluginsPath } =
  await import(new URL('./toolsets/nsis.js', appBuilder));

const wrapper = join(resolve(bundle), 'makensis.cmd');
await access(wrapper);
const platform = Object.getOwnPropertyDescriptor(process, 'platform');
let directory;
await withNativeNsisToolset({ path: wrapper }, async (flags) => {
  const configPath = './desktop/electron-builder.config.cjs';
  const argv = configureBuildCommand(yargs()).parseSync([
    '--config',
    configPath,
    '--win',
    '--arm64',
    ...flags,
  ]);
  const { config } = normalizeOptions(argv);
  assert.equal(config.extends, configPath);
  // Only test bundle selection and file presence on a non-Windows host.
  Object.defineProperty(process, 'platform', { value: 'win32' });
  try {
    const { path, env } = await getMakeNsisPath(config.toolsets.nsis);
    directory = env.NSISDIR;
    assert.equal(path, join(directory, 'Bin', 'makensis.exe'));
    await access(path);
    await access(await getNsisElevatePath(config.toolsets.nsis));
    if (platform.value === 'win32') {
      await access(await getNsisPluginsPath(config.toolsets.nsis));
    } else {
      await access(join(directory, 'Plugins', 'x86-unicode', 'nsisunz.dll'));
    }
  } finally {
    Object.defineProperty(process, 'platform', platform);
  }
});
await assert.rejects(stat(directory), { code: 'ENOENT' });
await access(wrapper);
console.log(
  'Builder selected the native compiler and the temporary copy was removed.'
);
