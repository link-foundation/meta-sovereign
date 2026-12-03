import { isAmbiguous } from '../automation/outbox.js';
import { saveAcknowledgedRecord } from '../storage/acknowledged-record.js';
import { confirmationDigest } from './confirmations.js';

const confirmedAction = 'message.send';
const inFlight = new WeakMap();

const failure = (code, message) => Object.assign(new Error(message), { code });
const conflict = () =>
  failure('send-id-conflict', 'This send ID belongs to another draft.');
const unknown = () =>
  failure('send-unknown', 'Check the conversation before sending again.');

// The text log is authoritative and flushing it avoids a full binary snapshot.
const flushLog = (store) =>
  store.flushLog ? store.flushLog() : store.flush?.();
const saveReceipt = (store, receipt) =>
  saveAcknowledgedRecord(store, receipt, () => flushLog(store));

const sendReceiptId = ({ source, chat, clientId }) =>
  `chat-send:${confirmationDigest(
    confirmedAction,
    JSON.stringify([source, chat, clientId])
  )}`;
const fingerprintOf = (draft) => confirmationDigest(confirmedAction, draft);

export const hasMatchingSendReceipt = async (store, draft) => {
  if (!draft.clientId) {
    return false;
  }
  const receipt = await store.get(sendReceiptId(draft));
  return receipt?.fingerprint === fingerprintOf(draft);
};

const replaySend = async (store, draft, receipt) => {
  if (receipt.state !== 'sent' || !Array.isArray(receipt.linkIds)) {
    throw unknown();
  }
  const current = await Promise.all(
    receipt.linkIds.map((id) => store.get(id).catch(() => null))
  );
  const links = current.filter(
    (link) =>
      link?.source === draft.source && link.chat === draft.chat && !link.deleted
  );
  return {
    status: 'sent',
    via: receipt.via,
    link: links.at(-1) ?? null,
    links,
    ...(receipt.edited ? { edited: true } : {}),
    ...(receipt.stored === false || links.length < current.length
      ? { stored: false }
      : {}),
    ...(receipt.scheduled ? { scheduled: true } : {}),
  };
};

const issueSend = async (store, log, draft, id, fingerprint, send) => {
  const existing = await store.get(id);
  if (existing) {
    if (existing.fingerprint !== fingerprint) {
      throw conflict();
    }
    return replaySend(store, draft, existing);
  }
  const receipt = {
    id,
    tokens: ['chat-send', draft.source],
    version: 1,
    fingerprint,
    state: 'sending',
  };
  await saveReceipt(store, receipt).catch(() => {
    throw failure('outbox-unavailable', 'Could not save the send reservation.');
  });
  const event = draft.source === 'hh' ? 'hh_send' : 'chat_send';
  let result;
  try {
    result = await send();
  } catch (error) {
    if (error?.safeToRetry !== true && isAmbiguous(error)) {
      throw unknown();
    }
    await store
      .delete(id)
      .then(() => flushLog(store))
      .catch(() => {
        log?.({ level: 'warn', event: `${event}_reservation_release_failed` });
      });
    throw error;
  }
  await saveReceipt(store, {
    ...receipt,
    state: 'sent',
    via: result.via,
    linkIds: result.links.map((link) => link.id),
    ...(result.edited ? { edited: true } : {}),
    ...(result.stored === false ? { stored: false } : {}),
    ...(result.scheduled ? { scheduled: true } : {}),
  }).catch(() => {
    log?.({ level: 'warn', event: `${event}_receipt_write_failed` });
  });
  return result;
};

export const sendMessageOnce = (store, ctx, draft, send) => {
  if (!draft.clientId) {
    return send();
  }
  const id = sendReceiptId(draft);
  const fingerprint = fingerprintOf(draft);
  let active = inFlight.get(store);
  if (!active) {
    active = new Map();
    inFlight.set(store, active);
  }
  const known = active.get(id);
  if (known) {
    if (known.fingerprint !== fingerprint) {
      throw conflict();
    }
    return known.promise;
  }
  const promise = issueSend(
    store,
    ctx.log,
    draft,
    id,
    fingerprint,
    send
  ).finally(() => active.delete(id));
  active.set(id, { fingerprint, promise });
  return promise;
};
