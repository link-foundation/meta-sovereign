import { randomUUID } from 'node:crypto';
import { hhExperienceWorkplaceControls } from './cv-experience-workplace-controls.js';
import { monitorCvSaves } from './cv-watch-monitor.js';
import {
  cvSaveAttempt,
  cvWorkplaceSaveResumes,
  cvWorkplaceMatchesJob,
  sameCvWorkplace,
} from './cv-watch-verification.js';
import { readCvSavedExports } from './cv-watch-export.js';
import { verifyOwnerCvSave } from './cv-save-cycle.js';
import { captureWorkplaceBaseline } from './cv-watch-workplace-baseline.js';
import { publishCvSave } from './cv-watch-publication.js';
import { cvWatchUrl } from './cv-watch-browser.js';
import { cvPrepareFailure } from './cv-prepare-record.js';
import { cvWorkplacePlanJob } from './cv-workplace-plan.js';
import {
  requireSingleCvWorkplace,
  sameCvMembership,
} from './cv-workplace-membership.js';

const sameTarget = (before, after) =>
  before.kind === after.kind &&
  (before.kind === 'about'
    ? before.hash === after.hash
    : before.recordId === after.recordId);

const watchedDecision = ({ raw, check, capture, finish }) => {
  let editor;
  let armed = false;
  let save;
  let changed = false;
  const preventConfirmation = (state = 'save-unconfirmed') => {
    changed = true;
    finish({ state });
  };
  return {
    receive({ event, form, formId }) {
      const sameEditor = Boolean(editor) && editor === formId;
      const sameUrl = form?.url === raw.url;
      switch (event) {
        case `${raw.kind}-opened`:
          if (!editor && sameUrl) {
            editor = formId;
            return capture(form).then((ready) => {
              armed = ready && !changed;
              return armed;
            });
          }
          break;
        case 'save':
          if (!save && sameEditor && sameUrl) {
            save = cvSaveAttempt(form);
            finish({ attempt: save });
          } else {
            preventConfirmation();
          }
          break;
        case 'overflow':
          preventConfirmation();
          break;
        case 'cancel':
          preventConfirmation(sameEditor ? 'owner-cancelled' : undefined);
          break;
        case `${raw.kind}-closed`:
          if (!save && sameEditor) {
            preventConfirmation();
          }
          break;
        case 'edit':
          if (save) {
            preventConfirmation();
          }
          break;
      }
    },
    relocated() {
      if (!save) {
        finish({ state: 'save-unconfirmed' });
      }
    },
    armed: () => armed,
    confirm() {
      check();
      if (changed) {
        throw cvPrepareFailure('draft');
      }
    },
  };
};

/** The owner is the only sender. Record the values at their trusted native click. */
export const observeCvPreparationSave = async ({
  store,
  options,
  session,
  change,
  prepared,
  signal,
  update,
  readExports = readCvSavedExports,
  verify = verifyOwnerCvSave,
  monitor = monitorCvSaves,
  durationMs = 30 * 60000,
}) => {
  const { page } = session;
  const { raw, before, after, anchor } = prepared;
  const check = () => signal.throwIfAborted();
  const controls = await hhExperienceWorkplaceControls({
    page,
    anchor,
    raw,
    hash: change.hash,
    check,
  });
  const result = Promise.withResolvers();
  let baseline;
  const watcher = watchedDecision({
    raw,
    check,
    capture: async (initial) => {
      if (initial.kind === 'workplace') {
        const passiveAlias = options.observeExisting && !change.plan;
        if (passiveAlias) {
          requireSingleCvWorkplace(
            cvWorkplaceSaveResumes(initial),
            change.hash
          );
        }
        const checkReviewedWorkplace = (saved) => {
          if (passiveAlias) {
            requireSingleCvWorkplace(saved.resumes, change.hash);
          }
          const job = change.plan
            ? cvWorkplacePlanJob(change.plan, 'baseline', saved.locale)
            : change.workplace.job;
          if (
            !saved.resumes.some(
              ({ hash, checked }) => hash === change.hash && checked
            ) ||
            (change.plan && !sameCvMembership(after.resumes, saved.resumes)) ||
            !cvWorkplaceMatchesJob(saved, job, job.industries)
          ) {
            throw cvPrepareFailure('baseline');
          }
        };
        baseline = await captureWorkplaceBaseline({
          session,
          store,
          initial,
          signal,
          readExports,
          checkSaved: before
            ? (saved) => {
                if (!sameCvWorkplace(before, saved)) {
                  throw cvPrepareFailure('baseline');
                }
              }
            : options.observeExisting
              ? checkReviewedWorkplace
              : undefined,
        });
      }
      return true;
    },
    finish: result.resolve,
  });
  const closed = () => result.resolve({ state: 'save-unconfirmed' });
  const navigated = (frame) => {
    if (frame === page.mainFrame()) {
      watcher.relocated();
    }
  };
  const stopped = () => result.resolve({ state: 'observation-stopped' });
  let armError;
  const failed = (error) => {
    if (!watcher.armed()) {
      armError = error;
    }
    closed();
  };
  let observer;
  let deadline;
  try {
    page.once('close', closed);
    page.on('framenavigated', navigated);
    signal.addEventListener('abort', stopped, { once: true });
    check();
    observer = await monitor({
      page,
      identityKey: controls.identityKey,
      receive: (value, actualUrl) => {
        cvWatchUrl(actualUrl);
        return watcher.receive(value);
      },
      failed,
    });
    check();
    if (!watcher.armed()) {
      throw armError ?? cvPrepareFailure('draft');
    }
    await update({ state: 'awaiting-save' });
    deadline = globalThis.setTimeout(stopped, durationMs);
    const decision = await result.promise;
    if (!decision.attempt) {
      return decision;
    }
    await update({ state: 'verifying' });
    const attempt = decision.attempt;
    if (!sameTarget(after, attempt)) {
      throw cvPrepareFailure('draft');
    }
    watcher.confirm();
    const verified = await verify({
      session,
      store,
      attempt,
      check: watcher.confirm,
      signal,
      readExports,
      workplaceMembership: baseline?.membership,
    });
    watcher.confirm();
    return await publishConfirmed({
      store,
      options,
      proposalRetained: change.plan
        ? sameCvWorkplace(after, attempt)
        : (attempt.kind === 'about' ? attempt.about : attempt.description) ===
          change.after,
      result: verified,
      check: watcher.confirm,
      update,
    });
  } finally {
    globalThis.clearTimeout(deadline);
    page.off('close', closed);
    page.off('framenavigated', navigated);
    signal.removeEventListener('abort', stopped);
    try {
      await observer?.stop();
    } finally {
      await controls.close();
    }
  }
};

const publishConfirmed = async ({
  store,
  options,
  proposalRetained,
  result,
  check,
  update,
}) => {
  const exports = result.exports.map(({ hash, sha256 }) => ({ hash, sha256 }));
  let confirmed;
  await publishCvSave({
    store,
    options,
    result,
    attemptId: randomUUID(),
    check,
    save: async ({ savedAt }) => {
      confirmed = {
        state: 'saved',
        ownerSave: { savedAt, proposalRetained, exports },
      };
      // The exact receipt must survive a failure while releasing the observer.
      await update(confirmed);
    },
  });
  return confirmed;
};
