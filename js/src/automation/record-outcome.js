/**
 * After a guarded send (R-Z3): the chat history and the run ledger. The
 * outbox already holds the truth, so a store that fails here never turns
 * a send that went out into a failure (and nothing is resent).
 */

import { runRecord } from './drafts.js';

const sentMessage = (draft, { at, via, automation, receipt }) => ({
  id: receipt?.id ?? `msg:${draft.source}:${draft.chat}:out-${Date.parse(at)}`,
  tokens: ['message', draft.source, String(draft.chat)],
  source: draft.source,
  chat: String(draft.chat),
  sender: 'me',
  body: draft.text,
  ...(draft.sticker ? { sticker: draft.sticker } : {}),
  ...(draft.sequence && draft.attachments
    ? { attachments: draft.attachments }
    : {}),
  timestamp: at,
  automation: automation.id,
  ...(via ? { via } : {}),
});

// Failures that say nothing happened to the ledger: it holds the truth.
const NO_RECORD = new Set([
  'already-sent',
  'send-in-doubt',
  'opted-out',
  'outbox-unavailable',
]);

const confirmedXReceipt = (draft, result) => {
  const { link, messageId, via } = result ?? {};
  return draft.source === 'x' &&
    via === 'api' &&
    link?.source === 'x' &&
    link.id === `msg:x:${messageId}` &&
    link.chat === String(draft.chat) &&
    link.outgoing === true &&
    link.delivery === 'sent'
    ? link
    : null;
};

const confirmedWhatsAppReceipt = (draft, result) => {
  const { link, messageId, via } = result ?? {};
  return draft.source === 'whatsapp' &&
    via === 'api' &&
    link?.source === 'whatsapp' &&
    link.id === `msg:whatsapp:${messageId}` &&
    link.chat === String(draft.chat) &&
    link.outgoing === true &&
    link.delivery === 'accepted' &&
    link.whatsappCloud
    ? link
    : null;
};

/** Write what happened; returns the run record. */
export const recordOutcome = async ({
  store,
  automation,
  draft,
  outcome,
  nowIso,
  log,
}) => {
  if (outcome.status === 'sent') {
    const at = outcome.outbox?.at ?? nowIso();
    const via = outcome.result?.via;
    const record = runRecord(automation, draft, { status: 'sent', at, via });
    const xReceipt = confirmedXReceipt(draft, outcome.result);
    const whatsAppReceipt = confirmedWhatsAppReceipt(draft, outcome.result);
    try {
      const message = whatsAppReceipt
        ? {
            ...whatsAppReceipt,
            via,
            automation: automation.id,
          }
        : sentMessage(draft, {
            at,
            via,
            automation,
            receipt: xReceipt ?? outcome.outbox?.vkReceipt,
          });
      if (xReceipt) {
        message.outgoing = xReceipt.outgoing;
        message.delivery = xReceipt.delivery;
      }
      await store.put(message);
      await store.put(record);
    } catch (error) {
      log({ event: 'sent_not_recorded', error: error.message });
    }
    return record;
  }
  const record = runRecord(automation, draft, {
    status: outcome.status,
    at: nowIso(),
    error: outcome.error,
    code: outcome.code,
  });
  if (!NO_RECORD.has(outcome.code)) {
    await store
      .put(record)
      .catch((error) =>
        log({ event: 'failure_not_recorded', error: error.message })
      );
  }
  return record;
};
