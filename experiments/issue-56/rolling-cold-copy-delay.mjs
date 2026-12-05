// Model one slow checkout-to-store copy in the spawned CLI without disk load.
import { promises as fs } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { basename } from 'node:path';

if (
  basename(process.argv[1] ?? '') === 'meta-sovereign.js' &&
  process.argv[2] === 'serve'
) {
  const copyFile = fs.copyFile;
  fs.copyFile = async (...args) => {
    fs.copyFile = copyFile;
    console.error(
      '[rolling-cold-copy-fixture] delaying first CLI snapshot copy'
    );
    await sleep(10_500);
    return copyFile(...args);
  };
}
