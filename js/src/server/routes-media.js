/**
 * Imported archive media (R-Z15):
 *   GET /api/media/<network>/<sha256>[.<ext>]
 * serves a file that an archive import (R-Z10 Facebook/Messenger,
 * Instagram, X, LinkedIn; R-Z15 WhatsApp) copied to
 * `<store>/media/<network>/<sha256><ext>`. The path is built only from
 * validated parts (a fixed network list, 64 hex digits, a fixed extension
 * list), so nothing outside that folder can be named. Pictures, audio and
 * video are shown inline; everything else, svg and html included, is
 * offered as a download with a sandboxing CSP. Audio and video answer
 * `Range`. The file is streamed, never read whole.
 */

import { createReadStream, promises as fs } from 'node:fs';
import path from 'node:path';
import { fail } from './util.js';
import { fromApp } from './routes-telegram-files.js';

import {
  archiveMediaContentType,
  archiveMediaInlineType,
  parseMediaPath,
} from '../sources/archive/media-path.js';

export {
  MEDIA_EXTENSIONS,
  MEDIA_NETWORKS,
  parseMediaPath,
} from '../sources/archive/media-path.js';

const IN_MEDIA = /^\/api\/media(\/|$)/;

const refuse = (res, status, code, error) =>
  fail(res, status, code, error) ?? true;
const notFound = (res) => refuse(res, 404, 'not-found', 'no such media file');

const rangeOf = (header, size) => {
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header ?? ''));
  if (!m || (m[1] === '' && m[2] === '')) {
    return null;
  }
  const start = Math.max(0, m[1] === '' ? size - Number(m[2]) : Number(m[1]));
  const end =
    m[1] === '' || m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  return start <= end && start < size
    ? { start, end }
    : { unsatisfiable: true };
};

// Some media loaders probe a resource with a two-byte request before decoding.
export const sendStaticAudio = (req, res, bytes, cacheHeaders) => {
  const validator = req.headers['if-range'];
  const range =
    req.method === 'GET' && (!validator || validator === cacheHeaders.etag)
      ? rangeOf(req.headers.range, bytes.length)
      : null;
  const headers = { ...cacheHeaders, 'accept-ranges': 'bytes' };
  if (range?.unsatisfiable) {
    res.writeHead(416, {
      ...headers,
      'content-range': `bytes */${bytes.length}`,
      'content-length': 0,
    });
    res.end();
    return true;
  }
  const payload = range ? bytes.subarray(range.start, range.end + 1) : bytes;
  res.writeHead(range ? 206 : 200, {
    ...headers,
    'content-length': payload.length,
    ...(range && {
      'content-range': `bytes ${range.start}-${range.end}/${bytes.length}`,
    }),
  });
  res.end(req.method === 'HEAD' ? undefined : payload);
  return true;
};

const send = ({ req, res, file, ext, size }) => {
  const inline = Boolean(archiveMediaInlineType(ext));
  const headers = {
    'content-type': archiveMediaContentType(ext),
    'x-content-type-options': 'nosniff',
    'content-disposition': inline
      ? 'inline'
      : `attachment; filename="media${ext ? `.${ext}` : ''}"`,
    'cache-control': 'private, max-age=3600',
    'content-security-policy': "sandbox; default-src 'none'",
    'accept-ranges': inline ? 'bytes' : 'none',
  };
  const range = inline ? rangeOf(req.headers.range, size) : null;
  if (range?.unsatisfiable) {
    res.writeHead(416, { ...headers, 'content-range': `bytes */${size}` });
    res.end();
    return true;
  }
  const part = range ?? { start: 0, end: size - 1 };
  res.writeHead(range ? 206 : 200, {
    ...headers,
    'content-length': size === 0 ? 0 : part.end - part.start + 1,
    ...(range
      ? { 'content-range': `bytes ${part.start}-${part.end}/${size}` }
      : {}),
  });
  if (req.method === 'HEAD' || size === 0) {
    res.end();
    return true;
  }
  const stream = createReadStream(file, part);
  stream.on('error', () => res.destroy());
  stream.pipe(res);
  return true;
};

/** GET /api/media/... (see the header). */
export const handleMediaGets = async (req, res, p, ctx) => {
  if (!IN_MEDIA.test(p) || (req.method !== 'GET' && req.method !== 'HEAD')) {
    return false;
  }
  if (!fromApp(req, ctx?.allowOrigins)) {
    return refuse(res, 403, 'forbidden', 'media loads only in the app');
  }
  const wanted = parseMediaPath(p);
  if (!wanted || !ctx?.storeDir) {
    return notFound(res);
  }
  const { network, sha256, ext } = wanted;
  const file = path.join(
    ctx.storeDir,
    'media',
    network,
    `${sha256}${ext ? `.${ext}` : ''}`
  );
  try {
    const info = await fs.lstat(file);
    return info.isFile()
      ? send({ req, res, file, ext, size: info.size })
      : notFound(res);
  } catch {
    return notFound(res);
  }
};
