/**
 * Archive uploads (R-Z23):
 *   POST /api/archive/upload?source=<network>&name=<file name>
 *        (application/octet-stream body: the file's bytes)
 *     -> { ok, imported, files: [{ name, imported, error? }], media?, chat? }
 *   GET /api/archive/upload?source=device-attachments
 *     -> { ok, deviceTransfer: 1 } on data servers with a media store
 *   POST /api/archive/upload?source=device-attachments
 *     -> { ok, saved, failed: [{ part, code }] } for a bounded device transfer
 *   GET /api/archive/upload?source=recovery-dump
 *     -> { ok, recoveryRestore: 1 } for a local workspace
 *   POST /api/archive/upload?source=recovery-dump
 *     -> { ok, recoveryRestore: 1, restored, format } for a checked Lino dump
 *
 * The page's import box sends an export it was given (a Facebook, X,
 * LinkedIn or WhatsApp .zip, a Telegram result.json, ...) here. The bytes
 * are streamed to a private temp folder in the store (never held in
 * memory, never base64, no general archive size cap) and read by the same importer
 * as auto-import (../sources/auto-import/files.js: a zip is opened in
 * place, media copied to `<store>/media/<network>/`); a WhatsApp export
 * keeps its own importer (../sources/whatsapp-file.js), which copies the
 * attachments its chat names. The temp file is removed afterwards, and
 * leftovers of a crash are swept on the next upload.
 *
 * Not JSON, so not isTrustedMutation's check: its own, as for the Telegram
 * upload — the bytes' type is not one a form on another site can send
 * without asking first (CORS), and another site's page is refused. A disk
 * without room for the file twice over (the file and what it becomes)
 * is refused before anything is written (507).
 */

import { createWriteStream, promises as fs } from 'node:fs';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { json } from './util.js';
import { classifyOrigin } from './cors.js';
import { safeMessage } from './redact.js';
import { enoughSpace } from '../storage/disk-space.js';
import { ensurePrivateDir } from '../storage/durable.js';
import { restoreBackup } from '../storage/backup.js';
import { recoveryFormatOf } from '../storage/recovery-dump.js';
import { RECOVERY_UPLOAD_SOURCE } from '../storage/recovery-formats.js';
import { autoImportRecipes } from '../sources/auto-import/recipes.js';
import { importDownloadedFile } from '../sources/auto-import/files.js';
import { importWhatsAppPath } from '../sources/whatsapp-file.js';
import {
  checkWhatsAppCloudArchiveSize,
  isWhatsAppCloudFile,
} from '../sources/whatsapp-cloud-archive.js';
import { isFatalWrite } from '../sources/archive/context.js';
import { DEVICE_TRANSFER_SOURCE } from '../sources/archive/device-transfer.js';
import {
  MAX_DEVICE_TRANSFER_BYTES,
  restoreDeviceTransfer,
} from '../sources/archive/restore-device-transfer.js';

export const ARCHIVE_UPLOAD_ROUTE = '/api/archive/upload';
const UPLOADS = 'uploads';
// A temp folder this old is a crashed upload's: no request lives that long.
const STALE_MS = 6 * 60 * 60_000;
const LOCAL_UPLOAD_CAPABILITIES = new Map([
  [DEVICE_TRANSFER_SOURCE, 'deviceTransfer'],
  [RECOVERY_UPLOAD_SOURCE, 'recoveryRestore'],
]);
/** How long a request may take to arrive (the server's `requestTimeout`). */
export const UPLOAD_TIMEOUT_MS = 3 * 60 * 60_000;

const reply = (res, status, body) =>
  json(res, status, { ok: status < 400, ...body }) ?? true;

// Refused before the body was read: drain it so the socket stays usable.
const refuse = (req, res, status, code, error) => {
  req.resume();
  return reply(res, status, { error, code });
};

/** A plain file name: no folders or control characters, at most 200 long. */
export const uploadName = (raw) => {
  const base = path.posix.basename(String(raw ?? '').replace(/\\/g, '/'));
  const clean = [...base]
    .filter((ch) => ch.charCodeAt(0) >= 0x20 && ch.charCodeAt(0) !== 0x7f)
    .join('')
    .slice(-200);
  return clean && clean !== '.' && clean !== '..' ? clean : 'archive';
};

const sweepStale = async (root, now = Date.now()) => {
  for (const name of await fs.readdir(root).catch(() => [])) {
    const dir = path.join(root, name);
    const stat = await fs.stat(dir).catch(() => null);
    if (stat?.isDirectory() && now - stat.mtimeMs > STALE_MS) {
      await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
    }
  }
};

const importUploaded = async (store, { source, name, file, mediaDir }) => {
  if (source === 'whatsapp') {
    const out = await importWhatsAppPath(store, name, file, { mediaDir });
    return { ...out, files: [{ name, imported: out.imported }] };
  }
  const files = await importDownloadedFile({
    store,
    provider: source,
    filePath: file,
    mediaDir,
  });
  return {
    imported: files.reduce((sum, row) => sum + (row.imported ?? 0), 0),
    files,
  };
};

// The answer's status: a full disk, a file with nothing to import, or done.
const statusOf = (out) => {
  if (out.files.some((row) => row.aborted)) {
    return 507;
  }
  return out.imported === 0 && out.files.every((row) => row.error) ? 400 : 200;
};

const failed = (out) => {
  const status = statusOf(out);
  if (status === 200) {
    return {};
  }
  const row = out.files.find((r) => r.error);
  return {
    error: row?.error ?? 'nothing to import',
    code: status === 507 ? 'store-write-failed' : 'bad-archive',
  };
};

const NOT_WHOLE = Object.freeze([
  400,
  { error: 'the file did not arrive whole; try again', code: 'upload-failed' },
]);

const restoreUploaded = async (file, storeDir) => {
  try {
    const result = await restoreDeviceTransfer(
      file,
      path.join(storeDir, 'media')
    );
    return [result.saved ? 200 : 422, result];
  } catch {
    return [
      400,
      { code: 'bad-device-transfer', error: 'invalid device transfer' },
    ];
  }
};

const restoreRecovery = async (store, file) => {
  try {
    const format = await recoveryFormatOf(file);
    if (format) {
      const restored = await restoreBackup(store, file);
      return [200, { recoveryRestore: 1, restored, format }];
    }
  } catch (error) {
    if (isFatalWrite(error)) {
      return [507, { code: 'store-write-failed', error: safeMessage(error) }];
    }
  }
  return [
    400,
    { code: 'bad-recovery-dump', error: 'could not restore the recovery dump' },
  ];
};

// The bytes to `file`, then the import: `[status, body]`.
const importInto = async (req, ctx, file, { source, name, size }) => {
  try {
    await pipeline(req, createWriteStream(file, { flags: 'wx', mode: 0o600 }));
  } catch {
    return NOT_WHOLE;
  }
  if ((await fs.stat(file)).size !== size) {
    return NOT_WHOLE;
  }
  if (source === DEVICE_TRANSFER_SOURCE) {
    return restoreUploaded(file, ctx.storeDir);
  }
  if (source === RECOVERY_UPLOAD_SOURCE) {
    return restoreRecovery(ctx.store, file);
  }
  try {
    const out = await importUploaded(ctx.store, {
      source,
      name,
      file,
      mediaDir: path.join(ctx.storeDir, 'media'),
    });
    return [statusOf(out), { ...out, ...failed(out) }];
  } catch (error) {
    // A full or unwritable disk is not a bad file (R-Z14).
    return isFatalWrite(error)
      ? [507, { error: safeMessage(error), code: 'store-write-failed' }]
      : [400, { error: safeMessage(error), code: 'bad-archive' }];
  }
};

// The temp folder is gone before the answer is sent.
const receive = async (req, res, ctx, wanted) => {
  const root = path.join(ctx.storeDir, UPLOADS);
  await ensurePrivateDir(root);
  await sweepStale(root);
  const dir = path.join(root, randomBytes(8).toString('hex'));
  await ensurePrivateDir(dir);
  let answer;
  try {
    answer = await importInto(req, ctx, path.join(dir, wanted.name), wanted);
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
  return reply(res, ...answer);
};

const uploadSizeError = (source, name, size) => {
  if (!Number.isSafeInteger(size) || size <= 0) {
    return [411, 'length-required', 'the file size is needed'];
  }
  if (source === DEVICE_TRANSFER_SOURCE && size > MAX_DEVICE_TRANSFER_BYTES) {
    return [413, 'device-transfer-size', 'the device transfer is too large'];
  }
  if (source === 'whatsapp' && isWhatsAppCloudFile(name)) {
    try {
      checkWhatsAppCloudArchiveSize(size);
    } catch (error) {
      return [413, 'bad-archive', error.message];
    }
  }
  return null;
};

const checkUpload = (req, ctx, { localCapability, permitted, source }) => {
  const type = String(req.headers['content-type'] ?? '').toLowerCase();
  if (
    !type.startsWith('application/octet-stream') ||
    !permitted ||
    (localCapability && ctx?.cloud)
  ) {
    return [403, 'forbidden', 'archives are sent from the app only'];
  }
  if (!localCapability && !Object.hasOwn(autoImportRecipes, source)) {
    return [400, 'bad-source', `no archive import for "${source}"`];
  }
  if (!ctx?.storeDir) {
    return [501, 'no-store', 'archive uploads need a store folder'];
  }
  return null;
};

const receiveUpload = async (store, req, res, ctx, source, query) => {
  const size = Number(req.headers['content-length']);
  const name =
    source === RECOVERY_UPLOAD_SOURCE
      ? 'recovery'
      : uploadName(query.get('name'));
  const invalidSize = uploadSizeError(source, name, size);
  if (invalidSize) {
    return refuse(req, res, ...invalidSize);
  }
  const space = await enoughSpace(ctx.storeDir, size * 2, ctx.diskFree);
  if (!space.ok) {
    return refuse(
      req,
      res,
      507,
      'low-disk',
      `not enough free disk space for this file: about ${Math.ceil(space.needed / 1048576)} MB needed`
    );
  }
  return receive(
    req,
    res,
    { ...ctx, store },
    {
      source,
      name,
      size,
    }
  );
};

/** Negotiate or receive an archive in the account's data store. */
export const handleArchiveUpload = async (store, req, res, p, ctx) => {
  if (p !== ARCHIVE_UPLOAD_ROUTE) {
    return false;
  }
  const query = new URL(req.url, 'http://local').searchParams;
  const source = query.get('source') ?? '';
  const localCapability = LOCAL_UPLOAD_CAPABILITIES.get(source);
  const permitted = classifyOrigin(req, ctx?.allowOrigins ?? []) !== 'denied';
  if (
    req.method === 'GET' &&
    localCapability &&
    permitted &&
    !ctx?.cloud &&
    ctx?.storeDir
  ) {
    return reply(res, 200, { [localCapability]: 1 });
  }
  if (req.method !== 'POST') {
    return false;
  }
  const invalid = checkUpload(req, ctx, { localCapability, permitted, source });
  return invalid
    ? refuse(req, res, ...invalid)
    : receiveUpload(store, req, res, ctx, source, query);
};
