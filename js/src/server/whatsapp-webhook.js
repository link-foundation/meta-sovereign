import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { WHATSAPP_CALLBACK } from '../transport/whatsapp-webhook-status.js';
import { mediaType } from '../transport/lino.js';
import { validateWhatsAppCloudArchive } from '../sources/whatsapp-cloud-archive.js';
import { whatsappWebhookToLinks } from '../sources/whatsapp.js';
import { stampSourceLink } from '../sources/index.js';
import {
  applyWhatsAppCloudStatus,
  recentWhatsAppCallback,
  whatsAppCloudStatuses,
} from '../sources/whatsapp-send-receipt.js';
import { importMessageVersions } from '../storage/message-version-id.js';
import { syncRecords } from '../storage/sync-deletions.js';
import { BodyError, bodyFailure, readBytes, text } from './util.js';

const MAX_EVENT_BYTES = 3_000_000;
const BODY_TIMEOUT_MS = 15_000;
const identifier = (value) =>
  typeof value === 'string' && /^\d{1,32}$/.test(value);
const digest = (value) => createHash('sha256').update(value).digest();

const whatsAppWebhookConfig = (env = process.env) => {
  const appSecret = env.MS_WHATSAPP_WEBHOOK_APP_SECRET;
  const verifyToken = env.MS_WHATSAPP_WEBHOOK_VERIFY_TOKEN;
  const accountId = env.MS_WHATSAPP_WEBHOOK_ACCOUNT_ID;
  const phoneId = env.MS_WHATSAPP_WEBHOOK_PHONE_ID;
  if (
    typeof appSecret !== 'string' ||
    !/^[a-f0-9]{32}$/i.test(appSecret) ||
    typeof verifyToken !== 'string' ||
    !/^[A-Za-z0-9._~-]{32,128}$/.test(verifyToken) ||
    !identifier(accountId) ||
    !identifier(phoneId)
  ) {
    return null;
  }
  return { appSecret, verifyToken: digest(verifyToken), accountId, phoneId };
};

const verifyChallenge = (res, params, config) => {
  const mode = params.getAll('hub.mode');
  const token = params.getAll('hub.verify_token');
  const challenge = params.getAll('hub.challenge');
  if (
    mode.length === 1 &&
    mode[0] === 'subscribe' &&
    token.length === 1 &&
    challenge.length === 1 &&
    /^[A-Za-z0-9._~-]{1,256}$/.test(challenge[0]) &&
    timingSafeEqual(config.verifyToken, digest(token[0]))
  ) {
    return text(res, 200, challenge[0]);
  }
  return text(res, 403, 'Verification refused');
};

const signatureFrom = (req) => {
  const value = req.headers['x-hub-signature-256'];
  return typeof value === 'string' && /^sha256=[a-f0-9]{64}$/i.test(value)
    ? Buffer.from(value.slice(7), 'hex')
    : null;
};

const belongsTo = (payload, { accountId, phoneId }) =>
  payload.entry.every(
    (entry) =>
      entry.id === accountId &&
      entry.changes.every(
        ({ field, value }) =>
          field !== 'messages' ||
          (value.messaging_product === 'whatsapp' &&
            value.metadata?.phone_number_id === phoneId)
      )
  );

const saveMessages = async (store, payload) => {
  const links = whatsappWebhookToLinks(payload).map((link) =>
    stampSourceLink(link, 'whatsapp')
  );
  // Use the message version write queue to exclude existing IDs and hard
  // deletes at admission. A new event has no earlier texts to record.
  const originalTexts = new Map(links.map(({ id }) => [id, []]));
  const saved = await store[importMessageVersions](links, originalTexts);
  return saved.length;
};

const unchanged = new Error('Already observed or unrelated delivery receipt');
const waitingForSend = new Error('Waiting for the local send receipt');

const saveCloudStatuses = async (store, payload) => {
  let updated = 0;
  for (const status of whatsAppCloudStatuses(payload)) {
    let found = false;
    try {
      await store.update(status.id, (before) => {
        found = Boolean(before);
        const next = applyWhatsAppCloudStatus(before, status);
        if (!next) {
          throw unchanged;
        }
        return next;
      });
      updated++;
    } catch (error) {
      if (error !== unchanged) {
        throw error;
      }
      if (
        !found &&
        recentWhatsAppCallback(status.callback) &&
        !(await store[syncRecords]?.has(status.id))
      ) {
        throw waitingForSend;
      }
    }
  }
  return updated;
};

const readStream = async (body, signal) => {
  const reader = body.getReader();
  const cancel = () => void reader.cancel().catch(() => {});
  signal.addEventListener('abort', cancel, { once: true });
  let length = 0;
  const chunks = [];
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (signal.aborted) {
        throw new BodyError(408, 'timeout', 'event body timed out');
      }
      if (done) {
        return Buffer.concat(chunks, length);
      }
      length += value.byteLength;
      if (length > MAX_EVENT_BYTES) {
        throw new BodyError(413, 'too-large', 'event body exceeds the limit');
      }
      chunks.push(value);
    }
  } finally {
    signal.removeEventListener('abort', cancel);
    cancel();
    reader.releaseLock();
  }
};

const readEventBytes = async (req) => {
  if (Object.hasOwn(req, 'webBody')) {
    return req.webBody
      ? readStream(req.webBody, globalThis.AbortSignal.timeout(BODY_TIMEOUT_MS))
      : Buffer.alloc(0);
  }
  const timer = globalThis.setTimeout(() => req.destroy(), BODY_TIMEOUT_MS);
  timer.unref?.();
  try {
    return await readBytes(req, { limit: MAX_EVENT_BYTES });
  } finally {
    globalThis.clearTimeout(timer);
  }
};

const receive = async (req, res, config, signature, save, passcode) => {
  let bytes;
  try {
    bytes = await readEventBytes(req);
  } catch (error) {
    const [status] = bodyFailure(error) ?? [400];
    return res.destroyed ? undefined : text(res, status, 'Event body refused');
  }
  const expected = createHmac('sha256', config.appSecret)
    .update(bytes)
    .digest();
  if (!timingSafeEqual(signature, expected)) {
    return text(res, 403, 'Signature refused');
  }
  let payload;
  try {
    payload = validateWhatsAppCloudArchive(
      JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
    );
  } catch {
    return text(res, 400, 'Event body refused');
  }
  if (!belongsTo(payload, config)) {
    return text(res, 403, 'Event account refused');
  }
  if (passcode.locked()) {
    return text(res, 423, 'Store is locked');
  }
  try {
    const counts = await save(payload);
    return { at: new Date().toISOString(), ...counts };
  } catch (error) {
    if (error === waitingForSend) {
      res.setHeader('retry-after', '1');
      return text(res, 503, 'Local send receipt pending');
    }
    return text(res, 503, 'Event could not be saved');
  }
};

export const createWhatsAppWebhook = ({ cloud, store, flush }) => {
  const config = cloud ? null : whatsAppWebhookConfig();
  const save = async (payload) => {
    const imported = await saveMessages(store, payload);
    const updated = await saveCloudStatuses(store, payload);
    // A prior attempt may have admitted rows in memory before flush failed.
    await flush();
    return { imported, ...(updated ? { updated } : {}) };
  };
  let receiving = false;
  let latest = null;
  const refuse = (req, res, status, message) => {
    req.resume?.();
    return text(res, status, message);
  };
  const respond = async (req, res, params, passcode) => {
    res.setHeader('cache-control', 'no-store');
    if (!config) {
      return refuse(req, res, 404, 'Callback unavailable');
    }
    if (passcode.locked()) {
      return refuse(req, res, 423, 'Store is locked');
    }
    if (req.method === 'GET') {
      return verifyChallenge(res, params, config);
    }
    if (req.method !== 'POST') {
      res.setHeader('allow', 'GET, POST');
      return refuse(req, res, 405, 'Method refused');
    }
    if (
      mediaType(req.headers['content-type']) !== 'application/json' ||
      ![undefined, 'identity'].includes(req.headers['content-encoding'])
    ) {
      return refuse(req, res, 415, 'Expected uncompressed JSON');
    }
    const signature = signatureFrom(req);
    if (!signature) {
      return refuse(req, res, 403, 'Signature refused');
    }
    if (Number(req.headers['content-length']) > MAX_EVENT_BYTES) {
      return refuse(req, res, 413, 'Event body exceeds the limit');
    }
    if (receiving) {
      res.setHeader('retry-after', '1');
      return refuse(req, res, 429, 'Callback busy');
    }
    receiving = true;
    try {
      const receipt = await receive(
        req,
        res,
        config,
        signature,
        save,
        passcode
      );
      if (receipt) {
        latest = receipt;
        text(res, 200, 'OK');
      }
    } finally {
      receiving = false;
    }
  };
  return {
    respond,
    status: () =>
      cloud
        ? { state: 'local-device-only' }
        : config
          ? {
              state: 'configured',
              callbackPath: WHATSAPP_CALLBACK,
              ...(latest && { latest }),
            }
          : { state: 'disabled' },
  };
};
