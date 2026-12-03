import { access, copyFile, cp, mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const defaultWindowsNsis = async () => {
  const builder = createRequire(import.meta.resolve('electron-builder'));
  const entry = pathToFileURL(builder.resolve('app-builder-lib'));
  const { getMakeNsisPath } = await import(
    new URL('./toolsets/nsis.js', entry)
  );
  return getMakeNsisPath();
};

/** Adapt the builder's checksum-verified Windows NSIS bundle for native spawn. */
export const withNativeNsisToolset = async ({ path: executable }, build) => {
  if (basename(executable).toLowerCase() !== 'makensis.cmd') {
    return build([]);
  }
  const bundle = dirname(executable);
  const windows = join(bundle, 'windows');
  await access(join(windows, 'Bin', 'makensis.exe'));
  const directory = await mkdtemp(join(tmpdir(), 'meta-sovereign-nsis-'));
  try {
    await cp(windows, directory, { recursive: true });
    await copyFile(join(bundle, 'elevate.exe'), join(directory, 'elevate.exe'));
    // A custom directory without makensis.cmd selects the builder's supported
    // Bin/makensis.exe path and sets NSISDIR to that directory. A single native
    // argument parse preserves the quotes in NSIS -X directives.
    return await build([`--config.toolsets.nsis.url=file://${directory}`]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
};
