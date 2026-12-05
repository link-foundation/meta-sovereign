import assert from 'node:assert/strict';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const installPath = resolve(process.argv[2] ?? 'js/mobile-build');
const require = createRequire(join(installPath, 'package.json'));
const cli = dirname(require.resolve('@capacitor/cli/package.json'));
const cliRequire = createRequire(join(cli, 'package.json'));
const { version } = cliRequire('tar/package.json');
const { extractTemplate } = cliRequire('./dist/util/template.js');
const manifest = require('./package.json');

assert.equal(version, manifest.overrides.tar);

const directory = await mkdtemp(
  join(tmpdir(), 'meta-sovereign-mobile-templates-')
);
try {
  for (const [platform, projectFile] of [
    ['android', 'settings.gradle'],
    ['ios-spm', 'App/App.xcodeproj/project.pbxproj'],
  ]) {
    const project = join(directory, platform);
    await extractTemplate(
      join(cli, 'assets', `${platform}-template.tar.gz`),
      project
    );
    assert.ok((await stat(join(project, projectFile))).size > 0);
    console.log(
      `Capacitor extracted the locked ${platform} template with tar ${version}`
    );
  }
} finally {
  await rm(directory, { recursive: true, force: true });
}
