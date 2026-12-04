import { browserName } from '../browser/policy.js';
import { createStoreQueue } from '../storage/serialized.js';
import { cvPreparationActive, cvPrepareOptions } from './cv-prepare-record.js';
import {
  cvWorkplacePlanKey,
  storedCvWorkplacePlan,
} from './cv-workplace-plan-storage.js';
import { cvWorkplacePreparationSource } from './cv-workplace-review-service.js';
import { cvWorkplaceFail } from './cv-workplace-plan.js';
import { saveTechnologyRecord } from './technology-storage.js';

const serialize = createStoreQueue();
const queueId = 'secret:jobs-cv-workplace-queue';
const queueSelection = (input) => {
  const browserSlot = browserName(input.browserSlot ?? 'jobs');
  const { fingerprint } = input;
  cvWorkplacePlanKey(fingerprint);
  return { browserSlot, fingerprint };
};
const sameSelection = (row, { browserSlot, fingerprint }) =>
  row.browserSlot === browserSlot && row.fingerprint === fingerprint;
const preparationInput = (row) => ({
  browserSlot: row.browserSlot,
  fingerprint: row.fingerprint,
  changeId: `${row.language}:workplace`,
  reviewKind: 'workplace',
  recordId: row.recordId,
  observeSave: true,
});
const savedAsReviewed = (receipt) =>
  receipt?.state === 'saved' && receipt.ownerSave.proposalRetained;

/** Queue entries refer to immutable reviewed plans and durable preparation receipts. */
export const createCvWorkplaceQueue = ({
  store,
  artifactRoot,
  preparation,
}) => {
  const status = preparation['cv-prepare-status'];
  const start = preparation['cv-prepare'];
  const readQueue = async () => (await store.get(queueId))?.rows ?? [];
  const writeQueue = (rows) =>
    saveTechnologyRecord(store, { id: queueId, rows });
  const readReceipt = async (row, attempt) => {
    if (!attempt) {
      return null;
    }
    const { preparation: receipt } = await status({
      ...preparationInput(row),
      observeExisting: false,
      ...attempt,
    });
    if (receipt?.hash && receipt.hash !== row.hash) {
      cvWorkplaceFail('conflict');
    }
    return receipt;
  };
  const summarize = async (row) => {
    const attempt = row.attempts.at(-1);
    const receipt = await readReceipt(row, attempt);
    const saved = savedAsReviewed(receipt);
    return {
      fingerprint: row.fingerprint,
      recordId: row.recordId,
      language: row.language,
      company: row.company,
      position: row.position,
      queuedAt: row.queuedAt,
      status: saved ? 'saved' : 'pending',
      ...(attempt && { requestId: attempt.requestId }),
      ...(receipt && { attemptState: receipt.state }),
      ...(saved && { savedAt: receipt.ownerSave.savedAt }),
    };
  };
  const enqueue = async (input) => {
    const selection = queueSelection(input);
    const rows = await readQueue();
    const existing = rows.find((row) => sameSelection(row, selection));
    if (existing) {
      return { item: await summarize(existing) };
    }
    const { plan } = await storedCvWorkplacePlan(store, selection);
    if (!plan) {
      cvWorkplaceFail('conflict');
    }
    const row = {
      ...selection,
      recordId: plan.recordId,
      hash: plan.source.identity.hash,
      language: plan.source.identity.language,
      company: plan.desired.company,
      position: plan.desired.position,
      queuedAt: new Date().toISOString(),
      attempts: [],
    };
    await cvWorkplacePreparationSource(
      { store, artifactRoot },
      preparationInput(row)
    );
    await writeQueue([...rows, row]);
    return { item: await summarize(row) };
  };
  const prepare = async (input) => {
    const { observeExisting, targetId, requestId } = input;
    const selection = queueSelection(input);
    const rows = await readQueue();
    const row = rows.find((item) => sameSelection(item, selection));
    if (!row) {
      cvWorkplaceFail('conflict');
    }
    const options = cvPrepareOptions({
      ...preparationInput(row),
      observeExisting,
      targetId,
      requestId,
    });
    const current = row.attempts.at(-1);
    const prior = row.attempts.find(
      (attempt) => attempt.requestId === requestId
    );
    if (prior) {
      if (
        prior.targetId !== options.targetId ||
        prior.observeExisting !== options.observeExisting
      ) {
        cvWorkplaceFail('conflict');
      }
      const receipt = await readReceipt(row, prior);
      if (receipt) {
        return { preparation: receipt };
      }
      if (prior !== current) {
        cvWorkplaceFail('conflict');
      }
      return start(options);
    }
    const receipt = await readReceipt(row, current);
    if (savedAsReviewed(receipt) || cvPreparationActive(receipt?.state)) {
      cvWorkplaceFail('conflict');
    }
    const duplicate = rows.some((item) =>
      item.attempts.some((attempt) => attempt.requestId === requestId)
    );
    const known = await status({ browserSlot: row.browserSlot, requestId });
    if (
      duplicate ||
      (known.preparation && known.preparation.state !== 'cancelled')
    ) {
      cvWorkplaceFail('conflict');
    }
    const next = {
      ...row,
      attempts: [
        ...row.attempts,
        {
          requestId,
          ...(options.targetId && { targetId: options.targetId }),
          ...(options.observeExisting && { observeExisting: true }),
        },
      ],
    };
    await writeQueue(rows.map((item) => (item === row ? next : item)));
    return start(options);
  };
  return {
    'cv-workplace-queue': async (input) => {
      const slot = browserName(input.browserSlot ?? 'jobs');
      const rows = (await readQueue()).filter(
        (row) => row.browserSlot === slot
      );
      return { items: await Promise.all(rows.map(summarize)) };
    },
    'cv-workplace-queue-add': (input) => serialize(store, () => enqueue(input)),
    'cv-workplace-queue-prepare': (input) =>
      serialize(store, () => prepare(input)),
  };
};
