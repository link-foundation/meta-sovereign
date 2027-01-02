#!/usr/bin/env node

import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const webRoot = path.join(root, 'js', 'src', 'web');
const outRoot = path.join(root, 'mobile', 'www');
const files = [
  'index.html',
  'app.css',
  'workspace.css',
  'terminal.html',
  'monaco.html',
  'workspace-agents.css',
  'workspace-layout.css',
  'workspace-inspector.css',
  'workspace-editor.css',
  'workspace-terminal.css',
  'workspace-skins.css',
  'chat-tree.css',
  'terminal.min.css',
  'monaco.min.css',
  'terminal.min.js',
  'monaco.min.js',
  'editor-worker.min.js',
  'json-worker.min.js',
  'app.min.js',
  'notification-chime.wav',
  'discovery-shell.js',
  'pattern-worker.js',
  'patterns-wasm.js',
  'pattern-matcher.wasm',
];

await rm(outRoot, { recursive: true, force: true });
await mkdir(outRoot, { recursive: true });
for (const file of files) {
  await cp(path.join(webRoot, file), path.join(outRoot, file));
}

await writeFile(
  path.join(outRoot, 'meta-sovereign-mobile.json'),
  `${JSON.stringify(
    {
      appId: 'foundation.link.meta.sovereign',
      discovery:
        'The iOS and Android shells browse _meta-sovereign._tcp when the owner searches for nearby servers. Managed shells can also inject configured discovery candidates.',
      generatedFrom: 'js/scripts/build-mobile.mjs',
    },
    null,
    2
  )}\n`
);

console.log(`mobile web assets written to ${path.relative(root, outRoot)}`);
