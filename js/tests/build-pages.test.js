/**
 * js/scripts/build-pages.mjs unit test — covers the GitHub Pages bundle
 * (R-L1..R-L5). Exercises the helper into a temp directory and
 * asserts every required artefact is present and well-formed.
 */

import { describe, it, expect } from 'test-anywhere';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { buildPages } from '../scripts/build-pages.mjs';

const REQUIRED_FILES = [
  'index.html',
  'app/index.html',
  '404.html',
  '.nojekyll',
  'manifest.webmanifest',
  'app.css',
  'workspace.css',
  'monaco.html',
  'monaco.min.js',
  'monaco.min.css',
  'terminal.html',
  'terminal.min.js',
  'terminal.min.css',
  'json-worker.min.js',
  'editor-worker.min.js',
  'app.min.js',
  'notification-chime.wav',
  'discover.js',
  'discovery-shell.js',
  'pattern-matcher.wasm',
];

describe('build-pages', () => {
  it('writes every required artefact into dist dir', async () => {
    const dest = await mkdtemp(join(tmpdir(), 'meta-sov-pages-'));
    try {
      const { written } = await buildPages({
        destDir: dest,
        skipBundle: true,
      });
      for (const name of REQUIRED_FILES) {
        expect(existsSync(join(dest, name))).toBe(true);
      }
      expect(written).toContain('404.html');
      expect(written).toContain('.nojekyll');
      expect(written).toContain('manifest.webmanifest');
    } finally {
      await rm(dest, { recursive: true, force: true });
    }
  });

  it('404.html mirrors index.html so SPA deep links resolve on Pages', async () => {
    const dest = await mkdtemp(join(tmpdir(), 'meta-sov-pages-'));
    try {
      await buildPages({ destDir: dest, skipBundle: true });
      const index = await readFile(join(dest, 'index.html'), 'utf8');
      const fallback = await readFile(join(dest, '404.html'), 'utf8');
      expect(fallback).toBe(index);
      expect(index).toMatch(/<div id="app">/);
    } finally {
      await rm(dest, { recursive: true, force: true });
    }
  });

  it('publishes the React app entry at /app/ using the same build assets', async () => {
    const sourceLanding = new URL(
      '../src/web/download/index.html',
      import.meta.url
    );
    const sourceHtml = await readFile(sourceLanding, 'utf8');
    const sourceHref = sourceHtml.match(
      /href="([^"]+)">open the web app<\/a>/
    )?.[1];
    expect(Boolean(sourceHref)).toBe(true);
    expect(existsSync(new URL(sourceHref, sourceLanding))).toBe(true);

    const dest = await mkdtemp(join(tmpdir(), 'meta-sov-pages-'));
    try {
      await buildPages({ destDir: dest, skipBundle: true });
      const index = await readFile(join(dest, 'index.html'), 'utf8');
      const app = await readFile(join(dest, 'app/index.html'), 'utf8');
      const rootUrl = new URL('https://fork.github.io/repository/');
      const appUrl = new URL('app/', rootUrl);
      const assets = (html, url) =>
        [...html.matchAll(/(?:src|href)="(\.{1,2}\/[^"]+)"/g)].map(
          (match) => new URL(match[1], url).href
        );
      expect(app).toContain('<div id="app">');
      expect(assets(app, appUrl)).toEqual(assets(index, rootUrl));
      expect(app).toContain('href="#root"');
      const landing = await readFile(join(dest, 'download/index.html'), 'utf8');
      expect(landing).toContain('href="../app/"');
    } finally {
      await rm(dest, { recursive: true, force: true });
    }
  });

  it('injects the web app manifest link and theme-color meta', async () => {
    const dest = await mkdtemp(join(tmpdir(), 'meta-sov-pages-'));
    try {
      await buildPages({ destDir: dest, skipBundle: true });
      const index = await readFile(join(dest, 'index.html'), 'utf8');
      expect(index).toMatch(/rel="manifest"/);
      expect(index).toMatch(/manifest\.webmanifest/);
      expect(index).toMatch(/name="theme-color"/);
      const assets = [
        ...index.matchAll(
          /(?:src|href)="\.\/(app\.[a-f0-9]{16}\.(?:min\.js|css))"/g
        ),
      ];
      expect(assets.length).toBe(2);
      for (const [, name] of assets) {
        expect(existsSync(join(dest, name))).toBe(true);
        const original = name.endsWith('.css') ? 'app.css' : 'app.min.js';
        expect(await readFile(join(dest, name), 'utf8')).toBe(
          await readFile(join(dest, original), 'utf8')
        );
      }
    } finally {
      await rm(dest, { recursive: true, force: true });
    }
  });

  it('writes a valid web app manifest', async () => {
    const dest = await mkdtemp(join(tmpdir(), 'meta-sov-pages-'));
    try {
      await buildPages({ destDir: dest, skipBundle: true });
      const raw = await readFile(join(dest, 'manifest.webmanifest'), 'utf8');
      const manifest = JSON.parse(raw);
      expect(manifest.name).toBe('meta-sovereign');
      expect(manifest.start_url).toBe('.');
      expect(manifest.display).toBe('standalone');
    } finally {
      await rm(dest, { recursive: true, force: true });
    }
  });

  it('is idempotent — re-running does not duplicate manifest tags', async () => {
    const dest = await mkdtemp(join(tmpdir(), 'meta-sov-pages-'));
    try {
      await buildPages({ destDir: dest, skipBundle: true });
      await buildPages({ destDir: dest, skipBundle: true });
      const index = await readFile(join(dest, 'index.html'), 'utf8');
      const matches = index.match(/manifest\.webmanifest/g) ?? [];
      expect(matches.length).toBe(1);
    } finally {
      await rm(dest, { recursive: true, force: true });
    }
  });

  it('publishes the desktop download page with every module it imports (issue #37)', async () => {
    const dest = await mkdtemp(join(tmpdir(), 'meta-sov-pages-'));
    try {
      const { written } = await buildPages({ destDir: dest, skipBundle: true });
      expect(written).toContain('download/index.html');
      expect(written).toContain('download/icon.svg');
      const html = await readFile(join(dest, 'download/index.html'), 'utf8');
      const referenced = [...html.matchAll(/(?:src|href)="\.\/([^"]+)"/g)];
      const pending = referenced.map((match) => match[1]);
      const seen = new Set();
      while (pending.length) {
        const name = pending.pop();
        if (seen.has(name)) {
          continue;
        }
        seen.add(name);
        expect(existsSync(join(dest, 'download', name))).toBe(true);
        if (name.endsWith('.js')) {
          const src = await readFile(join(dest, 'download', name), 'utf8');
          for (const match of src.matchAll(/from '\.\/([^']+)'/g)) {
            pending.push(match[1]);
          }
        }
      }
      expect(seen.has('page.js')).toBe(true);
      expect(seen.has('downloads.js')).toBe(true);
    } finally {
      await rm(dest, { recursive: true, force: true });
    }
  });
});
