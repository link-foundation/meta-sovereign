import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { installAndroidNearbyServers } from '../scripts/android-nearby-servers.mjs';

test('installs Android discovery once and preserves owner settings', async () => {
  const project = await mkdtemp(join(tmpdir(), 'meta-android-nearby-'));
  try {
    const appId = 'foundation.example.sovereign';
    const main = join(project, 'app', 'src', 'main');
    const java = join(main, 'java', ...appId.split('.'));
    const activity = join(java, 'MainActivity.java');
    const manifest = join(main, 'AndroidManifest.xml');
    await mkdir(java, { recursive: true });
    assert.equal(await installAndroidNearbyServers(project, appId), false);
    await writeFile(
      activity,
      `package ${appId};\nclass MainActivity extends BridgeActivity {
    void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        configureOwner();
    }
}\n`
    );
    await writeFile(
      manifest,
      `<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.INTERNET" />
</manifest>\n`
    );
    assert.equal(await installAndroidNearbyServers(project, appId), true);
    const [registered, permitted, plugin, deviceFiles] = await Promise.all([
      readFile(activity, 'utf8'),
      readFile(manifest, 'utf8'),
      readFile(join(java, 'NearbyServersPlugin.java'), 'utf8'),
      readFile(join(java, 'DeviceFilesPlugin.java'), 'utf8'),
    ]);
    assert.match(
      registered,
      /registerPlugin\(NearbyServersPlugin\.class\);\s+registerPlugin\(DeviceFilesPlugin\.class\);\s+super\.onCreate/
    );
    assert.match(registered, /configureOwner\(\);/);
    assert.match(permitted, /android\.permission\.INTERNET/);
    assert.match(permitted, /android\.permission\.ACCESS_LOCAL_NETWORK/);
    assert.match(deviceFiles, /ACTION_CREATE_DOCUMENT/);
    assert.equal(deviceFiles.split(/\r?\n/, 1)[0], `package ${appId};`);
    assert.equal(plugin.split(/\r?\n/, 1)[0], `package ${appId};`);
    assert.equal(await installAndroidNearbyServers(project, appId), true);
    assert.equal(await readFile(activity, 'utf8'), registered);
    assert.equal(await readFile(manifest, 'utf8'), permitted);
    await assert.rejects(installAndroidNearbyServers(project, '../java'));
  } finally {
    await rm(project, { recursive: true, force: true });
  }
});
