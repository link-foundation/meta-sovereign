import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  copyFile,
  appendFile,
  mkdtemp,
  mkdir,
  readFile,
  writeFile,
  rm,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

test('mobile wrapper invokes the declared Capacitor CLI without resolving another major', async () => {
  const fixture = await mkdtemp(join(tmpdir(), 'meta-mobile-cli-'));
  try {
    const bin = join(fixture, 'bin');
    await mkdir(bin);
    // npm and the mobile launcher are Node entry points, including when this
    // regression runs under Bun or Deno. No network/native project is used.
    const script =
      'console.log(JSON.stringify({ args: process.argv.slice(2), telemetry: process.env.CAP_TELEMETRY_DISABLED }))';
    const executable = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    await writeFile(
      join(bin, executable),
      process.platform === 'win32'
        ? '@node "%~dp0record.cjs" %*\r\n'
        : `#!/usr/bin/env node\n${script}\n`,
      { mode: 0o755 }
    );
    await writeFile(join(bin, 'record.cjs'), script);
    const result = spawnSync(
      'node',
      [resolve('js/scripts/mobile-platform.mjs'), 'sync'],
      {
        cwd: fixture,
        env: {
          ...process.env,
          PATH: `${bin}${process.platform === 'win32' ? ';' : ':'}${process.env.PATH}`,
        },
        encoding: 'utf8',
      }
    );
    assert.equal(result.status, 0, result.stderr);
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
    const invocation = JSON.parse(result.stdout.trim());
    assert.equal(invocation.telemetry, '1');
    assert.deepEqual(invocation.args, [
      'exec',
      '--yes',
      '--package',
      `@capacitor/cli@${pkg.peerDependencies['@capacitor/cli']}`,
      '--',
      'cap',
      'sync',
    ]);
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});

test('mobile wrapper executes the locked CLI directly when present', async () => {
  const fixture = await mkdtemp(join(tmpdir(), 'meta-mobile-lock-'));
  try {
    const scripts = join(fixture, 'js', 'scripts');
    const bin = join(
      fixture,
      'js',
      'mobile-build',
      'node_modules',
      '@capacitor',
      'cli',
      'bin'
    );
    await mkdir(scripts, { recursive: true });
    await mkdir(bin, { recursive: true });
    const app = join(fixture, 'ios', 'App', 'App');
    await mkdir(app, { recursive: true });
    await copyFile('package.json', join(fixture, 'package.json'));
    await copyFile(
      'js/scripts/mobile-platform.mjs',
      join(scripts, 'mobile-platform.mjs')
    );
    await copyFile(
      'js/scripts/ios-nearby-servers.mjs',
      join(scripts, 'ios-nearby-servers.mjs')
    );
    await copyFile(
      'js/scripts/android-nearby-servers.mjs',
      join(scripts, 'android-nearby-servers.mjs')
    );
    await copyFile(
      'js/mobile-build/NearbyServers.swift',
      join(fixture, 'js', 'mobile-build', 'NearbyServers.swift')
    );
    await copyFile(
      'js/mobile-build/DeviceFiles.swift',
      join(fixture, 'js', 'mobile-build', 'DeviceFiles.swift')
    );
    const viewPath = join(app, 'CapacitorView.swift');
    const plistPath = join(app, 'Info.plist');
    const appPath = join(app, 'App.swift');
    const appSource = [
      'WindowGroup {',
      '    CapacitorView()',
      '        .ignoresSafeArea()',
      '    Color.clear',
      '        .ignoresSafeArea()',
      '}',
      '',
    ].join('\r\n');
    await writeFile(appPath, appSource);
    await writeFile(
      viewPath,
      'func makeController() -> CAPBridgeViewController {\n    CAPBridgeViewController()\n}\n'
    );
    const ownerType = [
      '<dict>',
      '<key>UTTypeIdentifier</key><string>com.example.custom</string>',
      '<key>UTTypeTagSpecification</key>',
      '<dict><key>public.filename-extension</key><array><string>custom</string></array></dict>',
      '</dict>',
    ].join('');
    await writeFile(
      plistPath,
      `<plist><dict>
      <key>NSBonjourServices</key>
      <array><string>_other._tcp</string></array>
      <key>UTExportedTypeDeclarations</key>
      <array>${ownerType}</array>
      </dict></plist>`
    );
    await writeFile(
      join(scripts, 'command-process.mjs'),
      'export { spawnSync as spawnCommandSync } from "node:child_process";'
    );
    await writeFile(
      join(bin, 'capacitor'),
      'console.log(JSON.stringify({ args: process.argv.slice(2), telemetry: process.env.CAP_TELEMETRY_DISABLED }));'
    );
    const result = spawnSync(
      'node',
      [join(scripts, 'mobile-platform.mjs'), 'ios', 'sync'],
      {
        cwd: fixture,
        env: { ...process.env, npm_config_offline: 'true' },
        encoding: 'utf8',
      }
    );
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), {
      args: ['sync', 'ios'],
      telemetry: '1',
    });
    const view = await readFile(viewPath, 'utf8');
    const plist = await readFile(plistPath, 'utf8');
    const safeAreaSource = appSource.replace(
      '.ignoresSafeArea()',
      '.ignoresSafeArea(edges: .bottom)'
    );
    assert.equal(await readFile(appPath, 'utf8'), safeAreaSource);
    assert.match(view, /NearbyServersViewController\(\)/);
    assert.match(view, /registerPluginInstance\(NearbyServersPlugin\(\)\)/);
    assert.match(view, /registerPluginInstance\(DeviceFilesPlugin\(\)\)/);
    assert.match(view, /UIDocumentPickerViewController\(forExporting:/);
    assert.match(plist, /NSLocalNetworkUsageDescription/);
    assert.match(plist, /_other\._tcp/);
    assert.match(plist, /_meta-sovereign\._tcp/);
    assert.ok(plist.includes(ownerType));
    for (const extension of ['attachment', 'attachments']) {
      const identifier = `foundation.link.meta.sovereign.${extension}`;
      const type = plist
        .split(`<string>${identifier}</string>`)[1]
        ?.split('\n\t\t</dict>')[0];
      assert.ok(type, `Missing declaration for ${identifier}`);
      assert.ok(type.includes('<string>public.data</string>'));
      assert.ok(type.includes('<string>public.content</string>'));
      assert.ok(type.includes(`<string>ms-${extension}</string>`));
      assert.ok(
        type.includes(
          `<string>application/vnd.meta-sovereign.${extension}</string>`
        )
      );
    }
    const ownerCode = '// Preserved customization after the generated block.\n';
    await appendFile(viewPath, ownerCode);
    const again = spawnSync(
      'node',
      [join(scripts, 'mobile-platform.mjs'), 'sync'],
      { cwd: fixture, encoding: 'utf8' }
    );
    assert.equal(again.status, 0, again.stderr);
    assert.equal(await readFile(viewPath, 'utf8'), view + ownerCode);
    assert.equal(await readFile(plistPath, 'utf8'), plist);
    assert.equal(await readFile(appPath, 'utf8'), safeAreaSource);
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});
