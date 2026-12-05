import { promises as fs } from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPages } from '../../js/scripts/build-pages.mjs';
import { fixtureServerClose } from '../../js/tests/helpers/fixture-server.mjs';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
};

// Model directory indexes and the 404 fallback under a project subpath.
export const servePages = async (dir) => {
  const prefix = '/meta-sovereign/';
  const fallback = await fs.readFile(path.join(dir, '404.html'));
  const server = http.createServer(async (req, res) => {
    const pathname = new URL(req.url, 'http://fixture').pathname;
    const relative = pathname.startsWith(prefix)
      ? pathname.slice(prefix.length)
      : null;
    const file =
      relative === '' || relative?.endsWith('/')
        ? `${relative}index.html`
        : relative;
    const full = file && path.join(dir, file);
    const body =
      full && full.startsWith(dir + path.sep)
        ? await fs.readFile(full).catch(() => null)
        : null;
    res.writeHead(body ? 200 : 404, {
      'content-type': body
        ? (MIME[path.extname(full)] ?? 'application/octet-stream')
        : MIME['.html'],
    });
    res.end(body ?? fallback);
  });
  const close = fixtureServerClose(server, 'pages');
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${server.address().port}${prefix}`,
    close,
  };
};

if (path.resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'issue56-pages-'));
  let fixture;
  try {
    await buildPages({ destDir: directory, skipBundle: true });
    fixture = await servePages(directory);
    console.log(fixture.url);
    await new Promise((resolve) => {
      process.once('SIGINT', resolve);
      process.once('SIGTERM', resolve);
    });
  } finally {
    await fixture?.close();
    await fs.rm(directory, { force: true, recursive: true });
  }
}
