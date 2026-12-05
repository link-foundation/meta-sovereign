import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { promisify } from 'node:util';

const exec = promisify(execFile);

const saveBounds = (xml, name) => {
  if (
    !xml.includes(`text="${name}"`) ||
    !/package="com\.(?:google\.)?android\.documentsui"/.test(xml)
  ) {
    return null;
  }
  const button = xml
    .match(/<node\b[^>]+>/g)
    ?.find(
      (tag) =>
        tag.includes('resource-id="android:id/button1"') &&
        tag.includes('enabled="true"')
    );
  return button?.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/) || null;
};

const evaluateExport = ({ name, data }) => {
  const capacitor = globalThis.Capacitor;
  if (!capacitor?.isPluginAvailable('MetaSovereignDeviceFiles')) {
    throw new Error('Registered mobile document export plugin is unavailable');
  }
  const plugin = capacitor.Plugins.MetaSovereignDeviceFiles;
  globalThis.deviceExportReceipt = (async () => {
    const { id } = await plugin.begin({
      name,
      size: globalThis.atob(data).length,
    });
    try {
      await plugin.append({ id, data });
      return await plugin.save({ id });
    } finally {
      await plugin.discard({ id });
    }
  })();
  // A later CDP call reads the receipt after the test taps the native picker.
  globalThis.deviceExportReceipt.catch(() => {});
  return true;
};

export const verifyAndroidDocumentExport = async (evaluate, screenshot) => {
  const serial = process.env.ANDROID_SERIAL;
  if (!/^emulator-\d+$/.test(serial || '')) {
    throw new Error('Expected the hosted Android emulator serial');
  }
  const signal = globalThis.AbortSignal.timeout(60_000);
  const adb = async (...args) =>
    (await exec('adb', ['-s', serial, ...args], { signal, encoding: 'buffer' }))
      .stdout;

  const name = `ms-picker-check-${randomUUID()}.ms-attachment`;
  const dump = '/data/local/tmp/meta-sovereign-documents.xml';
  const payload = Buffer.from([0, 1, 2, 10, 13, 65, 128, 254, 255]);
  const start = `(${evaluateExport.toString()})(${JSON.stringify({
    name,
    data: payload.toString('base64'),
  })})`;
  await evaluate(start, signal);

  let bounds;
  for (let attempt = 0; attempt < 8 && !bounds; attempt += 1) {
    await adb('shell', 'uiautomator', 'dump', dump);
    const xml = (await adb('exec-out', 'cat', dump)).toString('utf8');
    bounds = saveBounds(xml, name);
    if (!bounds) {
      await delay(500, undefined, { signal });
    }
  }
  if (!bounds) {
    throw new Error(
      'Android DocumentsUI did not show an enabled Save button for the requested file'
    );
  }
  await writeFile(screenshot, await adb('exec-out', 'screencap', '-p'));
  const [, left, top, right, bottom] = bounds.map(Number);
  await adb(
    'shell',
    'input',
    'tap',
    String(Math.floor((left + right) / 2)),
    String(Math.floor((top + bottom) / 2))
  );

  const receipt = await evaluate('globalThis.deviceExportReceipt', signal);
  if (receipt?.saved !== true) {
    throw new Error(
      'Android document export did not acknowledge a completed write'
    );
  }
  // Use shell protocol with no PTY so binary data and exit codes both survive.
  for (const folder of ['Documents', 'Download']) {
    const bytes = await adb(
      'shell',
      '-T',
      'cat',
      `/sdcard/${folder}/${name}`
    ).catch(() => null);
    signal.throwIfAborted();
    if (!bytes) {
      continue;
    }
    if (!bytes.equals(payload)) {
      throw new Error(
        `Native document export returned different bytes in ${folder} (read ${bytes.length}, expected ${payload.length})`
      );
    }
    await adb('shell', 'rm', dump);
    console.log(
      `Android document picker saved and read back ${bytes.length} exact bytes in ${folder}.`
    );
    return;
  }
  throw new Error(
    'Android document export acknowledged the write, but neither shared folder contains the file'
  );
};
