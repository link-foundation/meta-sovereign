import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { withNativeNsisToolset } from '../scripts/windows-nsis-toolset.mjs';

const verifyStagedCompiler = async (compiler) => {
  const root = await mkdtemp(join(tmpdir(), 'nsis-bundle-fixture-'));
  const wrapper = join(root, 'makensis.cmd');
  const files = [
    [compiler, 'compiler'],
    ['windows/Plugins/x86-unicode/nsisunz.dll', 'plugin'],
    ['windows/Contrib/Graphics/Wizard/nsis3-metro.bmp', 'wizard'],
    ['elevate.exe', 'elevation helper'],
    ['makensis.cmd', 'wrapper'],
  ];
  try {
    for (const [file, contents] of files) {
      const filePath = join(root, file);
      await mkdir(dirname(filePath), { recursive: true });
      await writeFile(filePath, contents);
    }
    let staged;
    await assert.rejects(
      withNativeNsisToolset({ path: wrapper }, async ([flag]) => {
        const name = '--config.toolsets.nsis.url=file://';
        assert.ok(flag.startsWith(name));
        staged = flag.slice(name.length);
        assert.equal(
          await readFile(join(staged, 'Bin', 'makensis.exe'), 'utf8'),
          'compiler'
        );
        for (const [file, contents] of files.slice(1, -1)) {
          assert.equal(
            await readFile(
              join(staged, file.replace(/^windows\//u, '')),
              'utf8'
            ),
            contents
          );
        }
        await assert.rejects(stat(join(staged, 'makensis.cmd')), {
          code: 'ENOENT',
        });
        throw new Error('simulated packaging failure');
      }),
      /simulated packaging failure/u
    );
    await assert.rejects(stat(staged), { code: 'ENOENT' });
    assert.equal(await readFile(join(root, compiler), 'utf8'), 'compiler');
    assert.equal(await readFile(wrapper, 'utf8'), 'wrapper');
  } finally {
    await rm(root, { force: true, recursive: true });
  }
};

test('Windows packaging stages the NSIS 3.12 compiler and cleans up on failure', () =>
  verifyStagedCompiler('windows/Bin/makensis.exe'));

test('Windows packaging stages the NSIS 3.13 compiler and cleans up on failure', () =>
  verifyStagedCompiler('windows/makensis.exe'));

test('a direct NSIS compiler already provided by the builder needs no override', async () => {
  await withNativeNsisToolset({ path: 'makensis.exe' }, async (args) => {
    assert.deepEqual(args, []);
  });
});
