import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { verifyAndroidDocumentExport } from '../scripts/android-document-export-smoke.mjs';

test(
  'Android picker smoke taps the native Save control and checks the exact file',
  {
    skip: process.platform === 'win32',
  },
  async (t) => {
    const dir = await mkdtemp(join(tmpdir(), 'meta-android-picker-test-'));
    const previous = {
      PATH: process.env.PATH,
      ANDROID_SERIAL: process.env.ANDROID_SERIAL,
      META_TEST_DOCUMENT_DIR: process.env.META_TEST_DOCUMENT_DIR,
    };
    t.after(async () => {
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = value;
        }
      }
      await rm(dir, { recursive: true, force: true });
    });
    const doc = join(dir, 'filename');
    const data = join(dir, 'data');
    const screenshot = join(dir, 'document-picker.png');
    await writeFile(
      join(dir, 'adb'),
      `#!/usr/bin/env node
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {join} = require('node:path');
const dir = process.env.META_TEST_DOCUMENT_DIR;
const [flag, serial, scope, command, target, ...rest] = process.argv.slice(2);
assert.equal(flag, '-s');
assert.equal(serial, 'emulator-5554');
const pathForFile = () => {
  const name = fs.readFileSync(join(dir, 'filename'), 'utf8');
  const folder = fs.existsSync(join(dir, 'use-downloads')) ? 'Download' : 'Documents';
  return '/sdcard/' + folder + '/' + name;
};
const savedBytes = () => {
  const bytes = fs.readFileSync(join(dir, 'data'));
  return fs.existsSync(join(dir, 'wrong')) ? bytes.subarray(0, -1) : bytes;
};
if (scope === 'exec-out' && command === 'cat') {
  const name = fs.readFileSync(join(dir, 'filename'), 'utf8');
  if (target.endsWith('.xml')) {
    process.stdout.write('<hierarchy><node package="com.android.documentsui" text="' + name + '" />' +
      '<node text="Save" resource-id="android:id/button1" enabled="true" bounds="[10,20][30,60]" /></hierarchy>');
  } else {
    // adb exec-out can return exit status 0 and mix remote cat errors into stdout.
    process.stdout.write(target === pathForFile() ? savedBytes() : 'No such file or directory');
  }
} else if (scope === 'shell' && command === '-T' && target === 'cat') {
  if (rest[0] !== pathForFile()) {
    process.stderr.write('No such file or directory');
    process.exitCode = 1;
  } else {
    process.stdout.write(savedBytes());
  }
} else if (command === 'screencap') {
  assert.equal(target, '-p');
  process.stdout.write('fixture screenshot');
} else if (command === 'input') {
  assert.deepEqual([target, ...rest], ['tap', '20', '40']);
  fs.writeFileSync(join(dir, 'pressed'), 'pressed');
} else if (!['uiautomator', 'rm'].includes(command)) {
  throw new Error('Unexpected adb command');
}
`,
      { mode: 0o700 }
    );
    process.env.PATH = `${dir}${delimiter}${previous.PATH}`;
    process.env.ANDROID_SERIAL = 'emulator-5554';
    process.env.META_TEST_DOCUMENT_DIR = dir;

    const bridge = {
      begin: async ({ name }) => {
        await writeFile(doc, name);
        return { id: 'test-document' };
      },
      append: async ({ data: chunk }) => {
        await writeFile(data, Buffer.from(chunk, 'base64'));
      },
      save: async () => ({ saved: true }),
      discard: async () => {},
    };
    const page = {
      atob: globalThis.atob,
      Capacitor: {
        isPluginAvailable: () => true,
        Plugins: { MetaSovereignDeviceFiles: bridge },
      },
    };
    const evaluate = async (expression) => runInNewContext(expression, page);
    await verifyAndroidDocumentExport(evaluate, screenshot);
    assert.equal(await readFile(screenshot, 'utf8'), 'fixture screenshot');
    assert.equal(await readFile(join(dir, 'pressed'), 'utf8'), 'pressed');
    await writeFile(join(dir, 'use-downloads'), '');
    await verifyAndroidDocumentExport(evaluate, screenshot);
    await writeFile(join(dir, 'wrong'), '');
    await assert.rejects(
      verifyAndroidDocumentExport(evaluate, screenshot),
      /different bytes/
    );
  }
);
