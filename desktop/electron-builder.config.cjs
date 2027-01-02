'use strict';

// electron-builder configuration for the Meta Sovereign desktop app
// (issue #37). Build the web bundle and stage and package the app with:
//
//   npm run desktop:build -- [--linux|--mac|--win]
//
// Artifact names follow `js/src/web/download/downloads.js` (after
// `js/scripts/normalize-desktop-artifacts.mjs` renames Linux arch
// suffixes such as `x86_64`/`amd64` to `x64`), so the download page,
// the release workflow and electron-builder always agree.
//
// Paths are absolute because electron-builder resolves relative ones
// against `--projectDir` (the staged app), not this file.

const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const PREFIX = 'meta-sovereign-desktop';

// SQLite ships flat prebuild filenames for every OS/CPU. Filter per target,
// without mutating shared staging files when multiple architectures are built.
const sqlitePrebuilds = (...platforms) => ({
  files: [
    `!**/better-sqlite3/prebuilds/!(${platforms
      .map((name) => `${name}-\${arch}`)
      .join('|')}).node`,
  ],
});

const electronVersion = () => {
  if (process.env.META_SOVEREIGN_ELECTRON_VERSION) {
    return process.env.META_SOVEREIGN_ELECTRON_VERSION;
  }
  try {
    return require(require.resolve('electron/package.json', { paths: [ROOT] }))
      .version;
  } catch {
    // electron-builder falls back to its own detection and errors
    // clearly when electron is missing.
    return undefined;
  }
};

module.exports = {
  appId: 'foundation.link.meta.sovereign',
  productName: 'Meta Sovereign',
  executableName: 'meta-sovereign',
  copyright: 'Unlicense — released into the public domain',
  electronVersion: electronVersion(),
  asar: { unpack: ['**/@lydell/node-pty-*/prebuilds/**'] },
  // Provider imports have portable fallbacks; keep optional native accelerators
  // from triggering cross-platform source builds during packaging.
  nativeModules: { npmRebuild: false },
  // v27 includes checksummed native FPM bundles for Linux x64 and arm64.
  directories: {
    output: path.join(ROOT, 'dist', 'desktop', 'release'),
    buildResources: path.join(ROOT, 'desktop'),
  },
  fileOptions: { files: ['js/**/*', 'package.json', 'LICENSE', 'README.md'] },
  // Retain the existing updater-6 channel; this workflow has no manifest key.
  updateManifest: false,
  // Keep feeds readable by the current stable updater and installed clients.
  // Builder 27 otherwise assumes updater 7 and rejects our staged app.
  electronUpdaterCompatibility: '>=6',
  publish: [
    {
      provider: 'github',
      owner: 'link-foundation',
      repo: 'meta-sovereign',
      releaseType: 'release',
    },
  ],
  linux: {
    fileOptions: sqlitePrebuilds('linux', 'linuxmusl'),
    target: ['AppImage', 'deb', 'tar.gz'],
    category: 'Utility',
    // Keep the .desktop entry and the staged package.json `desktopName`
    // (js/scripts/prepare-desktop.mjs) in sync.
    synopsis: 'Local-first personal CRM and unified messenger',
    maintainer: 'Link Foundation <link-foundation@users.noreply.github.com>',
    artifactName: `${PREFIX}-linux-\${arch}-\${version}.\${ext}`,
  },
  mac: {
    fileOptions: sqlitePrebuilds('darwin'),
    // The top-level `executableName` also names the .app bundle, so
    // macOS gets the product name back ("Meta Sovereign.app").
    executableName: 'Meta Sovereign',
    target: ['dmg', 'zip'],
    category: 'public.app-category.productivity',
    extendInfo: {
      NSUserNotificationAlertStyle: 'alert',
      NSLocalNetworkUsageDescription:
        'Find nearby Meta Sovereign servers when you search in Settings.',
      NSContactsUsageDescription:
        'Import contacts from this Mac and its synced accounts into your local Meta Sovereign address book, after you review the import.',
    },
    artifactName: `${PREFIX}-macos-\${arch}-\${version}.\${ext}`,
    notarize: true,
    sign: {
      hardenedRuntime: true,
      entitlements: path.join(ROOT, 'desktop', 'entitlements.mac.plist'),
      entitlementsInherit: path.join(ROOT, 'desktop', 'entitlements.mac.plist'),
    },
  },
  dmg: {
    artifactName: `${PREFIX}-macos-\${arch}-\${version}.\${ext}`,
    title: 'Install Meta Sovereign',
  },
  win: {
    fileOptions: sqlitePrebuilds('win32'),
    icon: path.join(ROOT, 'desktop', 'icon.ico'),
    // Windows artifacts already ship unsigned (no Authenticode publisher).
    // Keep that channel explicit under v27's fail-closed signing policy.
    verifyUpdateCodeSignature: false,
    target: ['nsis', 'portable'],
  },
  nsis: {
    artifactName: `${PREFIX}-windows-installer-\${arch}-\${version}.\${ext}`,
    oneClick: false,
    perMachine: false,
    allowToChangeInstallationDirectory: true,
  },
  portable: {
    artifactName: `${PREFIX}-windows-portable-\${arch}-\${version}.\${ext}`,
  },
};
