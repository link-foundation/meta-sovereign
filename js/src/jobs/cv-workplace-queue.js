import { randomUUID } from 'node:crypto';
import { browserName } from '../browser/policy.js';
import { createStoreQueue } from '../storage/serialized.js';
import {
  cvPreparationActive,
  cvPrepareIdentity,
  cvPrepareOptions,
} from './cv-prepare-record.js';
import {
  cvWorkplacePlanKey,
  storedCvWorkplacePlan,
} from './cv-workplace-plan-storage.js';
import { cvWorkplacePreparationSource } from './cv-workplace-review-service.js';
import { cvWorkplaceFail } from './cv-workplace-plan.js';
import { verifyCvWorkplaceCounterparts } from './cv-workplace-counterpart.js';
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
const findAttempt = (row, requestId) =>
  row.attempts.find((attempt) => attempt.requestId === requestId);

/** Queue entries refer to immutable reviewed plans and durable preparation receipts. */
export const createCvWorkplaceQueue = ({
  store,
  artifactRoot,
  preparation,
}) => {
  const status = preparation['cv-prepare-status'];
  const start = preparation['cv-prepare'];
  const drain = preparation['cv-prepare-drain'];
  const readQueue = async () => (await store.get(queueId))?.rows ?? [];
  const writeQueue = (rows) =>
    saveTechnologyRecord(store, { id: queueId, rows });
  const readReceipt = async (row, attempt) => {
    if (!attempt) {
      return null;
    }
    const { preparation: receipt } = await status({
      ...preparationInput(row),
      requestId: attempt.requestId,
      targetId: attempt.targetId,
      observeExisting: Boolean(attempt.observeExisting),
      openEditor: Boolean(attempt.openEditor),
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
      ...(row.counterpartFingerprint && {
        counterpartFingerprint: row.counterpartFingerprint,
      }),
      status: saved ? 'saved' : row.withdrawnAt ? 'withdrawn' : 'pending',
      ...(attempt && { requestId: attempt.requestId }),
      ...(receipt && { attemptState: receipt.state }),
      ...(saved && { savedAt: receipt.ownerSave.savedAt }),
      ...(row.withdrawnAt && { withdrawnAt: row.withdrawnAt }),
    };
  };
  const reviewedRow = async (selection, queuedAt) => {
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
      queuedAt,
      attempts: [],
    };
    await cvWorkplacePreparationSource(
      { store, artifactRoot },
      preparationInput(row)
    );
    return { row, plan };
  };
  const enqueue = async (input) => {
    const selection = queueSelection(input);
    const rows = await readQueue();
    const existing = rows.find((row) => sameSelection(row, selection));
    if (existing) {
      return { item: await summarize(existing) };
    }
    const { row } = await reviewedRow(selection, new Date().toISOString());
    await writeQueue([...rows, row]);
    return { item: await summarize(row) };
  };
  const enqueuePair = async (input) => {
    const slot = input.browserSlot;
    const selections = [input.fingerprint, input.counterpartFingerprint].map(
      (fingerprint) => queueSelection({ browserSlot: slot, fingerprint })
    );
    const rows = await readQueue();
    const existing = selections.map((entry) =>
      rows.find((row) => sameSelection(row, entry))
    );
    if (existing.some(Boolean)) {
      const [a, b] = existing;
      if (
        !a ||
        !b ||
        a.counterpartFingerprint !== b.fingerprint ||
        b.counterpartFingerprint !== a.fingerprint
      ) {
        cvWorkplaceFail('conflict');
      }
      const pair = a.language === 'en' ? [a, b] : [b, a];
      return { items: await Promise.all(pair.map(summarize)) };
    }
    const queuedAt = new Date().toISOString();
    const reviewed = await Promise.all(
      selections.map((selection) => reviewedRow(selection, queuedAt))
    );
    const [english, russian] =
      reviewed[0].row.language === 'en' ? reviewed : reviewed.reverse();
    await verifyCvWorkplaceCounterparts(
      { store, artifactRoot },
      english.plan,
      russian.plan
    );
    const pair = [
      { ...english.row, counterpartFingerprint: russian.row.fingerprint },
      { ...russian.row, counterpartFingerprint: english.row.fingerprint },
    ];
    await writeQueue([...rows, ...pair]);
    return { items: await Promise.all(pair.map(summarize)) };
  };
  const firstPending = async (rows, browserSlot) => {
    for (const row of rows.filter((item) => item.browserSlot === browserSlot)) {
      if (row.withdrawnAt) {
        continue;
      }
      const attempt = row.attempts.at(-1);
      if (!savedAsReviewed(await readReceipt(row, attempt))) {
        return row;
      }
      // The Save can be durable before its native editor has released the lane.
      await drain({ browserSlot, requestId: attempt.requestId });
    }
    return undefined;
  };
  const withdraw = async (input) => {
    const selection = queueSelection(input);
    const rows = await readQueue();
    const row = rows.find((item) => sameSelection(item, selection));
    if (!row) {
      cvWorkplaceFail('conflict');
    }
    const related = rows.filter(
      (item) =>
        item === row ||
        (item.browserSlot === row.browserSlot &&
          item.fingerprint === row.counterpartFingerprint &&
          item.counterpartFingerprint === row.fingerprint)
    );
    if (row.counterpartFingerprint && related.length !== 2) {
      cvWorkplaceFail('conflict');
    }
    const items = await Promise.all(related.map(summarize));
    const selected = items.find((item) => item.fingerprint === row.fingerprint);
    if (
      selected.status === 'saved' ||
      items.some((item) => cvPreparationActive(item.attemptState))
    ) {
      cvWorkplaceFail('conflict');
    }
    const withdrawnAt = new Date().toISOString();
    const updated = new Map(
      related.flatMap((item, index) =>
        items[index].status === 'pending'
          ? [[item, { ...item, withdrawnAt }]]
          : []
      )
    );
    if (updated.size) {
      await writeQueue(rows.map((item) => updated.get(item) ?? item));
    }
    return {
      items: items.map((item, index) =>
        updated.has(related[index])
          ? { ...item, status: 'withdrawn', withdrawnAt }
          : item
      ),
    };
  };
  const selectRow = async (rows, input) => {
    if (input.next !== undefined && typeof input.next !== 'boolean') {
      cvWorkplaceFail();
    }
    if (!input.next) {
      const selection = queueSelection(input);
      return rows.find((row) => sameSelection(row, selection));
    }
    const { browserSlot, requestId } = cvPrepareIdentity(input);
    const replay = rows.find(
      (row) => row.browserSlot === browserSlot && findAttempt(row, requestId)
    );
    const selected = replay ?? (await firstPending(rows, browserSlot));
    if (
      input.fingerprint !== undefined &&
      input.fingerprint !== selected?.fingerprint
    ) {
      cvWorkplaceFail('conflict');
    }
    return selected;
  };
  const requireEnglishSave = async (row, rows) => {
    if (row.language !== 'ru' || !row.counterpartFingerprint) {
      return;
    }
    const english = rows.find(
      (entry) =>
        entry.browserSlot === row.browserSlot &&
        entry.language === 'en' &&
        entry.fingerprint === row.counterpartFingerprint &&
        entry.counterpartFingerprint === row.fingerprint
    );
    const attempt = english?.attempts.at(-1);
    if (!savedAsReviewed(await readReceipt(english, attempt))) {
      cvWorkplaceFail('conflict');
    }
    await drain({ browserSlot: row.browserSlot, requestId: attempt.requestId });
  };
  const prepare = async (input, active) => {
    const permitted = active ?? (() => true);
    const { next, observeExisting, openEditor, targetId, requestId } = input;
    const rows = await readQueue();
    const row = await selectRow(rows, input);
    if (!row) {
      cvWorkplaceFail('conflict');
    }
    const options = cvPrepareOptions({
      ...preparationInput(row),
      observeExisting,
      openEditor,
      targetId,
      requestId,
    });
    const current = row.attempts.at(-1);
    const prior = findAttempt(row, requestId);
    if (prior) {
      if (
        prior.targetId !== options.targetId ||
        prior.observeExisting !== options.observeExisting ||
        prior.openEditor !== options.openEditor ||
        Boolean(prior.next) !== Boolean(next)
      ) {
        cvWorkplaceFail('conflict');
      }
      const receipt = await readReceipt(row, prior);
      if (receipt) {
        return { preparation: receipt };
      }
      if (prior !== current || row.withdrawnAt) {
        cvWorkplaceFail('conflict');
      }
      return permitted() ? start(options, active) : undefined;
    }
    if (row.withdrawnAt) {
      cvWorkplaceFail('conflict');
    }
    await requireEnglishSave(row, rows);
    const receipt = await readReceipt(row, current);
    if (savedAsReviewed(receipt) || cvPreparationActive(receipt?.state)) {
      cvWorkplaceFail('conflict');
    }
    const duplicate = rows.some((item) => findAttempt(item, requestId));
    const known = await status({ browserSlot: row.browserSlot, requestId });
    if (
      duplicate ||
      (known.preparation && known.preparation.state !== 'cancelled')
    ) {
      cvWorkplaceFail('conflict');
    }
    const updated = {
      ...row,
      attempts: [
        ...row.attempts,
        {
          requestId,
          ...(options.targetId && { targetId: options.targetId }),
          ...(options.observeExisting && { observeExisting: true }),
          ...(options.openEditor && { openEditor: true }),
          ...(next && { next: true }),
          ...(active && { automatic: true }),
        },
      ],
    };
    if (!permitted()) {
      return undefined;
    }
    await writeQueue(rows.map((item) => (item === row ? updated : item)));
    return permitted() ? start(options, active) : undefined;
  };
  const maintain = async ({ browserSlot, active }) => {
    const row = await firstPending(await readQueue(), browserSlot);
    if (!row || !active()) {
      return Boolean(row);
    }
    const attempt = row.attempts.at(-1);
    const receipt = await readReceipt(row, attempt);
    const recover =
      receipt?.state === 'interrupted' &&
      attempt.openEditor &&
      !attempt.observeExisting;
    const resumeAdmission = !receipt && attempt?.automatic;
    if (!attempt || recover || resumeAdmission) {
      await prepare(
        {
          browserSlot,
          fingerprint: row.fingerprint,
          requestId: resumeAdmission ? attempt.requestId : randomUUID(),
          observeExisting:
            recover || (resumeAdmission && Boolean(attempt.observeExisting)),
          openEditor: true,
        },
        active
      );
    }
    return true;
  };
  const prepareAlias = async (options, active) => {
    // Priority applies to new maintenance requests. An accepted ID keeps its receipt.
    const { preparation: existing } = await status({
      browserSlot: options.browserSlot,
      requestId: options.requestId,
    });
    if (
      !existing &&
      (await firstPending(await readQueue(), options.browserSlot))
    ) {
      cvWorkplaceFail('workplace-pending');
    }
    if (active && !active()) {
      return;
    }
    return start(options, active);
  };
  const prepareWorkplace = async (options) => {
    const { preparation: existing } = await status({
      browserSlot: options.browserSlot,
      requestId: options.requestId,
    });
    if (!existing) {
      const queued = (await readQueue()).find((row) =>
        sameSelection(row, options)
      );
      if (queued?.counterpartFingerprint) {
        cvWorkplaceFail('conflict');
      }
      if (queued && options.observeSave) {
        cvWorkplaceFail(queued.withdrawnAt ? 'conflict' : 'workplace-pending');
      }
    }
    return start(options);
  };
  return {
    'cv-prepare': async (input, active) => {
      const options = cvPrepareOptions(input);
      switch (options.reviewKind) {
        case undefined:
          return serialize(store, () => prepareAlias(options, active));
        case 'workplace':
          return serialize(store, () => prepareWorkplace(options));
        default:
          return start(options);
      }
    },
    'cv-workplace-queue': async (input) => {
      const slot = browserName(input.browserSlot ?? 'jobs');
      const rows = (await readQueue()).filter(
        (row) => row.browserSlot === slot
      );
      return { items: await Promise.all(rows.map(summarize)) };
    },
    'cv-workplace-queue-add': (input) =>
      serialize(store, () =>
        input.counterpartFingerprint === undefined
          ? enqueue(input)
          : enqueuePair(input)
      ),
    'cv-workplace-queue-prepare': (input) =>
      serialize(store, () => prepare(input)),
    'cv-workplace-queue-withdraw': (input) =>
      serialize(store, () => withdraw(input)),
    maintainCvWorkplaceQueue: (input) =>
      serialize(store, () => maintain(input)),
  };
};
