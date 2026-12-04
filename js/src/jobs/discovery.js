import { saveAcknowledgedRecord } from '../storage/acknowledged-record.js';
import { acknowledgedRead, acknowledgedWrite } from './acknowledged-store.js';
import {
  hhSearchUrl,
  jobsBrowserOptions,
  jobsFailure,
  jobsSearchBrowserOptions,
} from './options.js';
import { retainJobReadBrowser } from './browser-slot-owner.js';
import { ownedVacancySnapshot } from '../assignments/vacancy.js';
import { clearRunVacancies } from '../assignments/vacancy-run-context.js';
import { storedVacancyChoices } from './vacancy-choice-service.js';
import { storedVacancySkips } from './vacancy-skip-service.js';
import {
  pendingDeferredVacancies,
  storedDeferredQuestions,
} from './deferred-questions.js';
import { vacancySelectionDecision } from './vacancy-selection.js';
import {
  discoveryKey,
  discoveryOptions,
  discoveryRecord,
  discoveryView,
  matchesDiscoveryRequest,
} from './discovery-data.js';
import { chooseSearchResume, resumeList } from './resume-list.js';
import { withResumeLanguages } from './resume-language-files.js';
import { confirmedVacancySearch } from './search-result.js';
import {
  freshSalaryLadder,
  salaryLadderStart,
  salaryTierSearch,
  salaryTierFloor,
  assessVacancySalary,
} from './salary-ladder.js';

const latest = (slot) => `secret:jobs-discovery-latest:${slot}`;
const immediate = (work) => work();
const safeCode = (error) =>
  typeof error.code === 'string' && /^[a-z\d-]{1,120}$/u.test(error.code)
    ? error.code
    : 'jobs-discovery-unavailable';
const defaultTrace =
  process.env.MS_JOBS_DISCOVERY_DEBUG === '1'
    ? (value) => console.error(value)
    : () => {};

const pageProgress = (record, options, result) => {
  const pages = record.pages + 1;
  const limit = record.entries.length === options.maxVacancies;
  const advance =
    !limit &&
    pages < options.maxPages &&
    result.nextPage === null &&
    salaryTierFloor(options, record.salaryTier) > 0;
  const reason = limit
    ? 'vacancy-limit'
    : result.nextPage === null &&
        !advance &&
        !(
          pages === options.maxPages &&
          salaryTierFloor(options, record.salaryTier) > 0
        )
      ? 'exhausted'
      : pages === options.maxPages
        ? 'page-limit'
        : null;
  return { pages, limit, advance, reason };
};

/** One finite owned read lane; only acknowledged checkpoints become public progress. */
class VacancyDiscovery {
  constructor({
    store,
    artifactRoot,
    run,
    readSearch,
    readVacancy,
    readResumes,
    retryWaiting = () => false,
    skipContext,
    now = Date.now,
    trace = defaultTrace,
  }) {
    Object.assign(this, {
      store,
      artifactRoot,
      run,
      readSearch,
      readVacancy,
      readResumes,
      retryWaiting,
      skipContext,
      now,
      trace,
    });
    this.tail = Promise.resolve();
  }
  enqueue(operation) {
    const task = this.tail.then(operation);
    this.tail = task.catch(() => {});
    return task;
  }
  async status(input = {}) {
    const { browserSlot } = jobsBrowserOptions(input);
    const requestId =
      input.requestId ??
      (this.current?.key.browserSlot === browserSlot
        ? this.current.key.requestId
        : undefined) ??
      (
        await acknowledgedRead(this.store, () =>
          this.store.get(latest(browserSlot))
        )
      )?.requestId;
    if (!requestId) {
      return discoveryView(null, false);
    }
    const key = discoveryKey({ browserSlot, requestId });
    const raw =
      this.current?.key.id === key.id
        ? this.current.record
        : await acknowledgedRead(this.store, () => this.store.get(key.id));
    return discoveryView(
      raw ? discoveryRecord(raw, key) : null,
      this.current?.key.id === key.id
    );
  }
  async save(owned, record) {
    discoveryRecord(record, owned.key);
    await acknowledgedWrite(this.store, immediate, () =>
      saveAcknowledgedRecord(this.store, record)
    );
    owned.record = record;
  }
  check(owned, signal) {
    if (this.now() >= Date.parse(owned.record.expiresAt)) {
      owned.expired = true;
      owned.controller.abort();
    }
    signal.throwIfAborted();
  }
  async entry(owned, card, signal) {
    const options = owned.record.options;
    let choices = await storedVacancyChoices(this.store, options);
    let skips = await storedVacancySkips(this.store, options);
    let decision = vacancySelectionDecision(
      card,
      choices,
      [],
      options.filters,
      skips,
      this.skipContext?.()
    );
    let capturedAt = null;
    let questions;
    let questionHeld = false;
    const deferQuestion = async () => {
      questions = await storedDeferredQuestions(this.store, options);
      questionHeld = (
        await pendingDeferredVacancies(this.store, options, questions)
      ).has(card.url);
      if (
        ['review', 'needs-description'].includes(decision.reason) &&
        questionHeld
      ) {
        decision = { ...decision, reason: 'question-deferred' };
      }
    };
    await deferQuestion();
    const pay = salaryLadderStart(options)
      ? {
          tier: owned.record.salaryTier,
          ...assessVacancySalary(
            card.salary,
            options.salaryConfig,
            salaryTierFloor(options, owned.record.salaryTier)
          ),
        }
      : null;
    const waiting = () =>
      this.retryWaiting({ url: card.url, browserSlot: options.browserSlot });
    if (
      // Selected vacancies contribute their complete description even when
      // later local text or salary checks exclude them from applications.
      ['review', 'needs-description', 'configured-text'].includes(
        decision.reason
      ) &&
      !waiting() &&
      !questionHeld
    ) {
      const snapshot = await acknowledgedWrite(this.store, immediate, () =>
        ownedVacancySnapshot({
          store: this.store,
          readVacancy: this.readVacancy,
          url: card.url,
          refresh: options.refresh,
          signal,
          browserOptions: { ...options, ...owned.browser },
          owner: this,
        })
      );
      this.check(owned, signal);
      capturedAt = snapshot.capturedAt;
      choices = await storedVacancyChoices(this.store, options);
      skips = await storedVacancySkips(this.store, options);
      decision = vacancySelectionDecision(
        card,
        choices,
        [snapshot],
        options.filters,
        skips,
        this.skipContext?.()
      );
      await deferQuestion();
    }
    if (
      ['review', 'needs-description'].includes(decision.reason) &&
      waiting()
    ) {
      decision = { ...decision, reason: 'retry-wait' };
    }
    return {
      card,
      decision,
      choiceRevision: choices.revision,
      skipRevision: skips.revision,
      questionRevision: questions.revision,
      capturedAt,
      ...(pay ? { pay } : {}),
    };
  }
  async cards(owned, cards, signal) {
    for (const card of cards) {
      this.check(owned, signal);
      const previous = owned.record.entries.findIndex(
        (row) => row.card.url === card.url
      );
      const entries = [...owned.record.entries];
      if (previous >= 0) {
        // A later positive responded marker dominates an earlier unresponded card.
        if (card.responded && !entries[previous].card.responded) {
          entries[previous] = await this.entry(owned, card, signal);
        }
        this.check(owned, signal);
        await this.save(owned, {
          ...owned.record,
          entries,
          duplicates: owned.record.duplicates + 1,
        });
        continue;
      }
      entries.push(await this.entry(owned, card, signal));
      this.check(owned, signal);
      await this.save(owned, { ...owned.record, entries });
      if (entries.length === owned.record.options.maxVacancies) {
        return;
      }
    }
  }
  async scan(owned, signal) {
    while (owned.record.phase === 'running') {
      this.check(owned, signal);
      const record = owned.record;
      const options = record.options;
      const search = {
        ...salaryTierSearch(options, record.salaryTier),
        page: record.nextPage,
      };
      this.trace({
        event: 'vacancy-discovery-page',
        page: record.nextPage,
        entries: record.entries.length,
      });
      const result = confirmedVacancySearch(
        await this.readSearch(hhSearchUrl(search), {
          ...options,
          ...owned.browser,
          signal,
          discoveryBudgetMs: Math.max(
            1,
            Date.parse(record.expiresAt) - this.now()
          ),
        }),
        search
      );
      this.check(owned, signal);
      await this.cards(owned, result.cards, signal);
      this.check(owned, signal);
      const { pages, limit, advance, reason } = pageProgress(
        owned.record,
        options,
        result
      );
      await this.save(owned, {
        ...owned.record,
        pages,
        nextPage: limit ? record.nextPage : advance ? 0 : result.nextPage,
        ...(advance ? { salaryTier: record.salaryTier + 1 } : {}),
        reason,
        phase: reason ? 'completed' : 'running',
      });
      if (advance) {
        for (let index = 0; index < owned.record.entries.length; index += 1) {
          const row = owned.record.entries[index];
          if (row.pay?.action !== 'defer') {
            continue;
          }
          this.check(owned, signal);
          const entries = [...owned.record.entries];
          entries[index] = await this.entry(owned, row.card, signal);
          this.check(owned, signal);
          await this.save(owned, { ...owned.record, entries });
        }
      }
    }
  }
  async cycle(owned, writer, accept) {
    const signal = globalThis.AbortSignal.any([
      writer,
      owned.controller.signal,
    ]);
    const began = this.now();
    const { options, resumeChoice } = await this.resolveSearch(
      owned.options,
      owned.browser,
      signal
    );
    const ladder = freshSalaryLadder(options, began);
    await this.save(owned, {
      id: options.id,
      version: 1,
      options,
      ...(resumeChoice ? { resumeChoice } : {}),
      signature: JSON.stringify(options),
      phase: 'running',
      reason: null,
      pages: 0,
      nextPage: ladder ? ladder.search.page : options.search.page,
      ...(ladder ? { salaryTier: 0 } : {}),
      entries: [],
      duplicates: 0,
      startedAt: new Date(began).toISOString(),
      expiresAt: new Date(began + options.durationMs).toISOString(),
      code: null,
    });
    await acknowledgedWrite(this.store, immediate, () =>
      saveAcknowledgedRecord(this.store, {
        id: latest(options.browserSlot),
        requestId: options.requestId,
      })
    );
    signal.throwIfAborted();
    accept(discoveryView(owned.record, true));
    const timer = globalThis.setTimeout(
      () => {
        owned.expired = true;
        owned.controller.abort();
      },
      Math.max(0, Date.parse(owned.record.expiresAt) - this.now())
    );
    timer.unref?.();
    try {
      await this.scan(owned, signal);
    } catch (error) {
      await this.finish(owned, signal, error);
    } finally {
      globalThis.clearTimeout(timer);
      this.trace({
        event: 'vacancy-discovery-ended',
        phase: owned.record.phase,
        pages: owned.record.pages,
        entries: owned.record.entries.length,
      });
    }
  }
  async resolveSearch(options, browser, signal) {
    if (!options.latestResume) {
      return { options };
    }
    const lookupSignal = globalThis.AbortSignal.any([
      signal,
      globalThis.AbortSignal.timeout(options.durationMs),
    ]);
    lookupSignal.throwIfAborted();
    const { browserSlot } = options;
    const raw = await this.readResumes({
      ...browser,
      signal: lookupSignal,
    });
    lookupSignal.throwIfAborted();
    const observed = resumeList(raw, browserSlot);
    const list =
      options.resumeLanguage === 'any'
        ? observed
        : await acknowledgedRead(this.store, () =>
            withResumeLanguages(
              { store: this.store, artifactRoot: this.artifactRoot },
              observed,
              lookupSignal
            )
          );
    lookupSignal.throwIfAborted();
    const resumeChoice = chooseSearchResume(list, {
      resumeLanguage: options.resumeLanguage,
    });
    const { hash } = resumeChoice;
    if (!hash) {
      throw jobsFailure(
        'resume-missing',
        'No résumé was observed in this slot.'
      );
    }
    return {
      options: { ...options, search: { ...options.search, resume: hash } },
      resumeChoice,
    };
  }
  async finish(owned, signal, error) {
    try {
      await this.save(owned, {
        ...owned.record,
        phase: owned.expired
          ? 'expired'
          : signal.aborted
            ? 'stopped'
            : 'failed',
        code: safeCode(error),
      });
    } catch (saveError) {
      this.trace({
        event: 'vacancy-discovery-final-save-refused',
        code: safeCode(saveError),
      });
      // The earlier acknowledged running record is rendered as interrupted after drain.
    }
  }
  async start(input) {
    const options = discoveryOptions(input);
    if (input.confirm !== true) {
      throw jobsFailure(
        'discovery-confirmation',
        'Confirm finite browser discovery.'
      );
    }
    const previous = await acknowledgedRead(this.store, () =>
      this.store.get(options.id)
    );
    if (previous) {
      const record = discoveryRecord(previous, options);
      if (!matchesDiscoveryRequest(record, options)) {
        throw jobsFailure(
          'discovery-conflict',
          'This discovery ID belongs to different settings.'
        );
      }
      return this.status(options);
    }
    if (this.current) {
      throw jobsFailure('busy', 'Another discovery is still owned.');
    }
    const admission = Promise.withResolvers();
    const browser = jobsSearchBrowserOptions(options);
    const owned = {
      key: options,
      options,
      browser: {
        ...browser,
        ...(browser.retention && {
          release: retainJobReadBrowser(browser.browserSlot, browser.retention),
        }),
      },
      record: null,
      controller: new AbortController(),
    };
    this.current = owned;
    owned.work = this.run((writer) =>
      this.cycle(owned, writer, admission.resolve)
    );
    owned.work.catch(admission.reject).finally(() => {
      if (this.current === owned) {
        this.current = null;
      }
    });
    return admission.promise;
  }
  async stop(input) {
    const key = discoveryKey(input);
    if (this.current?.key.id === key.id) {
      this.current.controller.abort();
      await this.current.work.catch(() => {});
    }
    return this.status(input);
  }
}
export const createVacancyDiscovery = (options) => {
  const service = new VacancyDiscovery(options);
  return {
    operations: {
      'discovery-start': (input) => service.enqueue(() => service.start(input)),
      'discovery-status': (input) => service.status(input),
      'discovery-stop': (input) => service.enqueue(() => service.stop(input)),
      'discovery-drain': async (input) => {
        const owned = service.current;
        if (owned && (!input || discoveryKey(input).id === owned.key.id)) {
          await owned.work;
        }
      },
    },
    stop: async () => {
      service.current?.controller.abort();
      await service.current?.work.catch(() => {});
      clearRunVacancies(service.store, service);
    },
  };
};
