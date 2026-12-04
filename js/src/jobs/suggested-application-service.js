import { createHash } from 'node:crypto';
import { saveAcknowledgedRecord } from '../storage/acknowledged-record.js';
import { acknowledgedRead, acknowledgedWrite } from './acknowledged-store.js';
import { applicationBatchKey } from './application-batch-data.js';
import { discoveryBatchUrls } from './application-batch-discovery.js';
import { discoveryKey } from './discovery-data.js';
import { jobsFailure } from './options.js';
import { suggestedApplicationOptions } from './suggested-application-options.js';
import { vacancyChoiceSlot } from './vacancy-choice.js';

const latest = (slot) => `secret:jobs-suggested-application-latest:${slot}`;
const suggestedKey = (input) => {
  const { browserSlot, requestId } = applicationBatchKey(input);
  return {
    browserSlot,
    requestId,
    id: `secret:jobs-suggested-application:${browserSlot}:${requestId}`,
  };
};
const refused = (reason) =>
  jobsFailure(
    `application-batch-${reason}`,
    'Suggested application batch was not confirmed.'
  );
const phases = ['discovering', 'empty', 'stopped', 'failed', 'batch'];
const readIntent = (row, key) => {
  if (!row) {
    return null;
  }
  if (
    row.id !== key.id ||
    row.version !== 1 ||
    !/^[a-f0-9]{64}$/u.test(row.signature ?? '') ||
    !phases.includes(row.phase)
  ) {
    throw refused('unconfirmed');
  }
  return row;
};
const safeCode = (error) =>
  /^jobs-[a-z0-9-]{1,70}$/u.test(error?.code ?? '')
    ? error.code
    : 'jobs-application-batch-unconfirmed';
const view = (suggested = null) => ({
  ok: true,
  mode: 'hh-suggested-application-batch',
  suggested,
});
const discoverySummary = (discovery) =>
  discovery && {
    phase: discovery.phase,
    resume: discovery.options.search.resume,
    eligible: discoveryBatchUrls(discovery).length,
    ...(discovery.resumeChoice ? { resumeChoice: discovery.resumeChoice } : {}),
  };

/** Own only the discovery-to-batch handoff. The batch keeps its native writer. */
export class SuggestedApplicationService {
  constructor({ store, run, discoveries, applications, startBatch }) {
    Object.assign(this, { store, run, discoveries, applications, startBatch });
    this.generation = 0;
  }
  async status(input = {}) {
    const browserSlot = vacancyChoiceSlot(input);
    const requestId =
      input.requestId ??
      (
        await acknowledgedRead(this.store, () =>
          this.store.get(latest(browserSlot))
        )
      )?.requestId;
    if (!requestId) {
      return view();
    }
    const key = suggestedKey({ browserSlot, requestId });
    const intent = await acknowledgedRead(this.store, async () =>
      readIntent(await this.store.get(key.id), key)
    );
    if (!intent) {
      return view();
    }
    const [{ discovery }, { batch }] = await Promise.all([
      this.discoveries['discovery-status'](key),
      this.applications['application-batch-status'](key),
    ]);
    const ownsBatch =
      intent.phase === 'batch' && batch?.discoveryRequestId === requestId;
    const ongoing = this.current?.key.id === key.id;
    return view({
      browserSlot,
      requestId,
      phase: ownsBatch
        ? 'batch'
        : (intent.phase === 'discovering' && !ongoing) ||
            intent.phase === 'batch'
          ? 'interrupted'
          : intent.phase,
      active: ongoing || Boolean(ownsBatch && batch.active),
      discovery: discoverySummary(discovery),
      code: intent.code ?? null,
    });
  }
  async start(input) {
    if (input?.confirm !== true) {
      throw refused('confirmation');
    }
    const generation = this.generation;
    const options = suggestedApplicationOptions(input);
    const key = suggestedKey(input);
    const signature = createHash('sha256')
      .update(options.signature)
      .digest('hex');
    const existing = await acknowledgedRead(this.store, async () =>
      readIntent(await this.store.get(key.id), key)
    );
    if (existing) {
      if (existing.signature !== signature) {
        throw refused('conflict');
      }
      return this.status(key);
    }
    if (this.current || generation !== this.generation) {
      throw refused('busy');
    }
    const intent = { id: key.id, version: 1, signature, phase: 'discovering' };
    const owned = { key, intent, controller: new AbortController() };
    this.current = owned;
    const admission = acknowledgedWrite(
      this.store,
      this.run,
      async (signal) => {
        const reserved = await Promise.all([
          this.store.get(key.id),
          this.store.get(discoveryKey(key).id),
          this.store.get(applicationBatchKey(key).id),
        ]);
        if (reserved.some(Boolean)) {
          throw refused('conflict');
        }
        await saveAcknowledgedRecord(this.store, intent);
        await saveAcknowledgedRecord(this.store, {
          id: latest(key.browserSlot),
          requestId: key.requestId,
        });
        signal.throwIfAborted();
      }
    );
    owned.work = admission
      .then(() => this.handoff(owned, options))
      .finally(() => {
        this.current = null;
      });
    owned.work.catch(() => {});
    await admission;
    if (owned.controller.signal.aborted) {
      await owned.work;
      return this.status(key);
    }
    return view({
      browserSlot: key.browserSlot,
      requestId: key.requestId,
      phase: 'discovering',
      active: true,
      discovery: null,
      code: null,
    });
  }
  async handoff(owned, { discovery, batch }) {
    const { controller, key, intent } = owned;
    const signal = controller.signal;
    let phase;
    let code;
    try {
      signal.throwIfAborted();
      owned.discoveryStarted = true;
      await this.discoveries['discovery-start']({
        ...discovery,
        confirm: true,
      });
      await this.discoveries['discovery-drain'](key);
      const { discovery: receipt } =
        await this.discoveries['discovery-status'](key);
      owned.discoveryStarted = false;
      signal.throwIfAborted();
      if (receipt?.phase === 'stopped') {
        phase = 'stopped';
      } else if (receipt?.phase !== 'completed') {
        phase = 'failed';
        code = safeCode(receipt);
      } else if (!discoveryBatchUrls(receipt).length) {
        phase = 'empty';
      } else {
        await this.startBatch({ ...batch, confirm: true }, signal);
        if (signal.aborted) {
          await this.applications['application-batch-stop'](key);
        }
        phase = 'batch';
      }
    } catch (error) {
      phase = signal.aborted ? 'stopped' : 'failed';
      code = signal.aborted ? undefined : safeCode(error);
    }
    await saveAcknowledgedRecord(this.store, {
      ...intent,
      phase,
      code: code ?? null,
    });
  }
  async interrupt(owned) {
    owned.controller.abort();
    try {
      if (owned.discoveryStarted) {
        await this.discoveries['discovery-stop'](owned.key);
      }
    } finally {
      await owned.work;
    }
  }
  async stop(input) {
    const key = suggestedKey(input);
    if (this.current?.key.id === key.id) {
      await this.interrupt(this.current);
    } else {
      const { suggested } = await this.status(key);
      if (suggested?.phase === 'batch' && suggested.active) {
        await this.applications['application-batch-stop'](key);
      }
    }
    return this.status(key);
  }
  async cancel() {
    this.generation++;
    if (this.current) {
      await this.interrupt(this.current);
    }
  }
}
