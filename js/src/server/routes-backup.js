/**
 * Backup HTTP surface (R-A4 + ROADMAP §4 backup→restore round-trip).
 *
 * Endpoints (gated on `archiveDir` being configured at startup so a
 * read-only browser-bound deployment cannot accidentally write to disk):
 *
 *   GET    /api/backups            -> list available archives
 *   GET    /api/backups/file?file=  -> stream an independent Lino recovery dump
 *   POST   /api/backups            -> create one now (optional passphrase)
 *   POST   /api/backups/restore    -> { file, passphrase? } -> restored count
 *
 * The list endpoint returns the on-disk filenames sorted oldest-first
 * so the UI can show them as a timeline. The full path stays server-
 * side; the UI only sees basenames it must echo back to the restore
 * endpoint, and we re-resolve under `archiveDir` to prevent traversal.
 */

import { constants, promises as fs } from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { json, readBody } from './util.js';
import { safeMessage } from './redact.js';
import { fromApp } from './routes-telegram-files.js';
import {
  isBackupFile,
  makeBackup,
  restoreBackup,
  pruneBackups,
} from '../storage/backup.js';
import {
  isRecoveryFile,
  recoveryFormatOfHandle,
  recoveryFormats,
  pruneRecoveryDumps,
} from '../storage/recovery-dump.js';

const portableName = (name) =>
  typeof name === 'string' &&
  /^[a-z\d._-]{1,255}$/i.test(name) &&
  isRecoveryFile(name);

const listFiles = async (archiveDir) => {
  const entries = await fs.readdir(archiveDir).catch(() => []);
  const ours = entries.filter(isBackupFile).sort();
  const out = [];
  for (const f of ours) {
    const file = path.join(archiveDir, f);
    const entry = await fs.lstat(file).catch(() => null);
    const stat = entry?.isSymbolicLink()
      ? await fs.stat(file).catch(() => null)
      : entry;
    if (stat) {
      const format = isRecoveryFile(f)
        ? f.endsWith('.bin')
          ? 'binary'
          : 'text'
        : 'archive';
      out.push({
        file: f,
        size: stat.size,
        mtime: stat.mtime.toISOString(),
        encrypted: f.endsWith('.enc'),
        ...(entry.isFile() && portableName(f) ? { downloadable: true } : {}),
        format,
      });
    }
  }
  return out;
};

const safeUnder = (dir, name) => {
  const resolved = path.resolve(dir, name);
  if (resolved !== dir && !resolved.startsWith(dir + path.sep)) {
    return null;
  }
  return resolved;
};

const handleList = async (res, archiveDir) => {
  json(res, 200, await listFiles(archiveDir));
  return true;
};

const downloadRecovery = async (req, res, archiveDir, allowOrigins) => {
  if (!fromApp(req, allowOrigins)) {
    return json(res, 403, { code: 'forbidden', error: 'use the app' }) ?? true;
  }
  const name = new URL(req.url, 'http://local').searchParams.get('file');
  const missing = () =>
    json(res, 404, { code: 'not-found', error: 'recovery dump not found' }) ??
    true;
  if (!portableName(name)) {
    return missing();
  }
  const file = path.join(archiveDir, name);
  const expected = await fs.lstat(file).catch(() => null);
  if (!expected?.isFile()) {
    return missing();
  }
  const fd = await fs
    .open(
      file,
      constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK
    )
    .catch(() => null);
  if (!fd) {
    return missing();
  }
  try {
    const stat = await fd.stat().catch(() => null);
    if (
      !stat?.isFile() ||
      stat.dev !== expected.dev ||
      stat.ino !== expected.ino
    ) {
      return missing();
    }
    const format = await recoveryFormatOfHandle(fd).catch(() => null);
    if (format !== (name.endsWith('.bin') ? 'binary' : 'text')) {
      return missing();
    }
    res.writeHead(200, {
      'content-type': 'application/octet-stream',
      'content-disposition': `attachment; filename="${name}"`,
      'content-length': stat.size,
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
    });
    if (req.method === 'HEAD') {
      res.end();
    } else {
      await pipeline(fd.createReadStream({ end: stat.size - 1 }), res).catch(
        () => res.destroy()
      );
    }
    return true;
  } finally {
    await fd.close();
  }
};

// The passphrase typed on the page, else the server's own
// MS_SECRET_PASSPHRASE: with one the archive is encrypted and holds the
// secrets; without, it leaves them out and says so (R-Z2).
const handleCreate = async (
  store,
  req,
  res,
  archiveDir,
  fallback,
  recovery
) => {
  const body = await readBody(req, { allowEmpty: false });
  const passphrase = body.passphrase || fallback || null;
  let formats;
  const settings = await recovery?.get();
  const keep = body.keep ?? settings?.keep;
  try {
    formats = recoveryFormats(body.formats ?? settings?.formats);
  } catch (error) {
    json(res, 400, { ok: false, error: safeMessage(error), code: error.code });
    return true;
  }
  try {
    const made = await makeBackup(store, {
      archiveDir,
      passphrase,
      recoveryFormats: formats,
    });
    if (made.skipped) {
      // Fail closed and say why (R-Z14).
      json(res, 507, {
        ok: false,
        error: 'Not enough free disk space for a backup',
        code: 'LOW_DISK',
        needed: made.needed,
        free: made.free,
      });
      return true;
    }
    if (typeof keep === 'number' && keep > 0) {
      await pruneBackups({ archiveDir, keep, passphrase });
      await pruneRecoveryDumps({ archiveDir, keep });
    }
    json(res, 200, {
      file: path.basename(made.file),
      links: made.links,
      secrets: made.secrets,
      secretsExcluded: made.secretsExcluded,
      recovery: made.recovery.map((dump) => ({
        ...dump,
        file: path.basename(dump.file),
      })),
    });
  } catch (error) {
    json(res, 500, {
      ok: false,
      error: safeMessage(error),
      code: error.code ?? 'BACKUP_FAILED',
    });
  }
  return true;
};

const handleRestore = async (store, req, res, archiveDir, fallback) => {
  const body = await readBody(req, { allowEmpty: false });
  const target =
    typeof body.file === 'string' && body.file
      ? safeUnder(archiveDir, body.file)
      : null;
  if (!target) {
    json(res, 400, { error: 'file is required and must be in archiveDir' });
    return true;
  }
  try {
    await fs.access(target);
  } catch {
    json(res, 404, { error: 'backup file not found' });
    return true;
  }
  try {
    const restored = await restoreBackup(store, target, {
      passphrase: body.passphrase || fallback || null,
    });
    json(res, 200, { restored, file: body.file });
  } catch (error) {
    json(res, 400, {
      ok: false,
      error: safeMessage(error),
      code: error.code ?? 'RESTORE_FAILED',
    });
  }
  return true;
};

const handleSettings = async (req, res, recovery, archiveDir) => {
  if (req.method === 'GET') {
    json(res, 200, recovery ? await recovery.get() : { available: false });
    return true;
  }
  if (req.method !== 'POST' || !archiveDir || !recovery) {
    return false;
  }
  const body = await readBody(req, { allowEmpty: false });
  try {
    json(res, 200, { ok: true, settings: await recovery.save(body) });
  } catch (error) {
    const badSetting = ['BACKUP_SETTINGS', 'BACKUP_FORMAT'].includes(
      error.code
    );
    json(res, badSetting ? 400 : 500, {
      ok: false,
      code: error.code ?? 'BACKUP_SETTINGS_FAILED',
      error: safeMessage(error),
    });
  }
  return true;
};

export const handleBackupRoutes = async (
  store,
  req,
  res,
  p,
  archiveDir,
  { fallbackPassphrase = null, recovery = null, allowOrigins } = {}
) => {
  if (p === '/api/backups/settings') {
    return handleSettings(req, res, recovery, archiveDir);
  }
  if (!archiveDir) {
    return false;
  }
  if (p === '/api/backups/file' && ['GET', 'HEAD'].includes(req.method)) {
    return downloadRecovery(req, res, archiveDir, allowOrigins);
  }
  if (p === '/api/backups' && req.method === 'GET') {
    return handleList(res, archiveDir);
  }
  if (p === '/api/backups' && req.method === 'POST') {
    return handleCreate(
      store,
      req,
      res,
      archiveDir,
      fallbackPassphrase,
      recovery
    );
  }
  if (p === '/api/backups/restore' && req.method === 'POST') {
    return handleRestore(store, req, res, archiveDir, fallbackPassphrase);
  }
  return false;
};
