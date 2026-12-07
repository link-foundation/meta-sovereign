import { promises as fs } from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import {
  ARCHIVE_CATALOG_ROUTE,
  CATALOG_VERSION,
  catalogEncoding,
  encodeCatalogRecord,
} from '../sources/archive/device-catalog.js';
import {
  MEDIA_NETWORKS,
  parseMediaPath,
} from '../sources/archive/media-path.js';
import { fromApp } from './routes-telegram-files.js';
import { fail } from './util.js';

const stat = (name) =>
  fs.lstat(name).catch((error) => {
    if (error.code !== 'ENOENT') {
      throw error;
    }
    return null;
  });

async function* mediaEntries(root) {
  if (!(await stat(root))?.isDirectory()) {
    return;
  }
  for (const network of MEDIA_NETWORKS) {
    const folder = path.join(root, network);
    if (!(await stat(folder))?.isDirectory()) {
      continue;
    }
    const directory = await fs.opendir(folder);
    for await (const entry of directory) {
      const mediaPath = `/api/media/${network}/${entry.name}`;
      if (entry.isFile() && parseMediaPath(mediaPath)) {
        const info = await stat(path.join(folder, entry.name));
        if (info?.isFile()) {
          yield { kind: 'file', path: mediaPath, size: info.size };
        }
      }
    }
  }
}

async function* catalog(root, type, res) {
  yield encodeCatalogRecord(
    { kind: 'catalog', version: CATALOG_VERSION },
    type
  );
  let files = 0;
  for await (const file of mediaEntries(root)) {
    if (res.destroyed) {
      return;
    }
    files += 1;
    yield encodeCatalogRecord(file, type);
  }
  yield encodeCatalogRecord({ kind: 'end', files }, type);
}

export const handleArchiveCatalog = async (req, res, url, ctx) => {
  if (
    url.pathname !== ARCHIVE_CATALOG_ROUTE ||
    (req.method !== 'HEAD' && req.method !== 'GET')
  ) {
    return false;
  }
  if (!fromApp(req, ctx.allowOrigins)) {
    fail(res, 403, 'forbidden', 'media loads only in the app');
    return true;
  }
  if (ctx.cloud || !ctx.storeDir) {
    fail(res, 404, 'not-found', 'no local archive catalog');
    return true;
  }
  const headers = { 'cache-control': 'no-store' };
  if (req.method === 'HEAD') {
    res.writeHead(204, headers);
    res.end();
    return true;
  }
  const type = catalogEncoding(url.searchParams.get('encoding'));
  res.writeHead(200, {
    ...headers,
    'content-type': 'application/octet-stream',
    'x-content-type-options': 'nosniff',
  });
  try {
    await pipeline(
      Readable.from(catalog(path.join(ctx.storeDir, 'media'), type, res), {
        objectMode: false,
      }),
      res
    );
  } catch (error) {
    if (error.code !== 'ERR_STREAM_PREMATURE_CLOSE') {
      ctx.log?.({
        level: 'warn',
        event: 'archive_catalog_read_failed',
        code: error.code,
      });
    }
  }
  return true;
};
