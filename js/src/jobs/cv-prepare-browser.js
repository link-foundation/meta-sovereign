import { setTimeout as delay } from 'node:timers/promises';
import { prepareCvControlledText } from './cv-prepare-text.js';
import { readCvAboutPreparation } from './cv-prepare-document.js';
import { cvWatchUrl } from './cv-watch-browser.js';
import { cvPrepareFailure } from './cv-prepare-record.js';
import { traceCvWatch } from './cv-watch-trace.js';
import { readCvEditorDocument } from './cv-watch-document.js';
import { cvSaveAttempt } from './cv-watch-verification.js';

const aboutField = 'textarea[data-qa="resume-editor-about"]';
const normalized = (text) =>
  text
    .replace(/\r/gu, '')
    .replace(/[^\S\n]+/gu, ' ')
    .trim();

/** Arm trusted Save observation on the owner's existing controlled field. */
export const observeNativeCvAbout = async ({
  session,
  change,
  check,
  withPrepared,
}) => {
  const { page, commander } = session;
  check();
  const url = cvWatchUrl(page.url()).href;
  const [anchor, ...others] = await page.locator(aboutField).elementHandles();
  try {
    if (!anchor || others.length) {
      throw cvPrepareFailure('draft');
    }
    const state = await commander.evaluate({
      fn: readCvAboutPreparation,
      args: [],
    });
    const raw = await commander.evaluate({
      fn: readCvEditorDocument,
      args: [],
    });
    check();
    if (
      page.url() !== url ||
      state.challenge ||
      state.foreign ||
      state.aboutCount !== 1 ||
      !state.controlled ||
      !state.writable ||
      state.hash !== change.hash ||
      raw?.kind !== 'about' ||
      raw.url !== url ||
      raw.hash !== change.hash ||
      raw.about !== state.about ||
      state.about !== state.controlledValue
    ) {
      throw cvPrepareFailure('draft');
    }
    return await withPrepared({ raw, after: cvSaveAttempt(raw), anchor });
  } finally {
    await Promise.all([anchor, ...others].map((handle) => handle?.dispose()));
  }
};

/** Exact existing CV only. No navigation, cancellation or provider Save. */
export const prepareNativeCvAbout = async ({
  session,
  change,
  check,
  phase,
  readinessMs = 20000,
  settleMs = 750,
  withPrepared,
}) => {
  const { page, commander } = session;
  const read = async () => {
    check();
    cvWatchUrl(page.url());
    const state = await commander.evaluate({
      fn: readCvAboutPreparation,
      args: [],
    });
    check();
    if (state.hash !== change.hash || state.challenge) {
      throw cvPrepareFailure('page');
    }
    return state;
  };
  const wait = async (test) => {
    const deadline = Date.now() + readinessMs;
    do {
      const state = await read();
      if (test(state)) {
        return state;
      }
      await delay(50);
      check();
    } while (Date.now() < deadline);
    throw cvPrepareFailure('hydration');
  };
  if ((await read()).open) {
    throw cvPrepareFailure('draft');
  }
  await wait((state) => {
    if (state.open) {
      throw cvPrepareFailure('draft');
    }
    return state.ready && state.openerReady;
  });
  await phase('opening');
  if ((await read()).open) {
    throw cvPrepareFailure('draft');
  }
  await page
    .locator('[data-qa="resume-edit-button-about"]')
    .click({ timeout: 10000 });
  const before = await wait((state) => {
    if (state.foreign) {
      throw cvPrepareFailure('draft');
    }
    return state.aboutCount === 1 && state.controlled && state.writable;
  });
  if (
    normalized(before.about) !== normalized(change.before) ||
    before.controlledValue !== before.about ||
    (before.maxLength >= 0 && change.after.length > before.maxLength)
  ) {
    throw cvPrepareFailure('baseline');
  }
  return await prepareCvControlledText({
    page,
    selector: aboutField,
    before: before.about,
    after: change.after,
    maxLength: before.maxLength,
    read: async (expected, controlled) => {
      const state = await read();
      return (
        !state.foreign &&
        state.writable &&
        state.about === expected &&
        (!controlled || state.controlledValue === expected)
      );
    },
    wait: () =>
      wait(
        (state) =>
          state.about === change.after && state.controlledValue === change.after
      ),
    check,
    phase,
    settleMs,
    withPrepared: async (anchor) => {
      traceCvWatch('about-prepared', { state: 'prepared' });
      if (withPrepared) {
        const raw = await commander.evaluate({
          fn: readCvEditorDocument,
          args: [],
        });
        check();
        if (
          raw?.kind !== 'about' ||
          raw.hash !== change.hash ||
          raw.about !== change.after
        ) {
          throw cvPrepareFailure('draft');
        }
        return await withPrepared({ raw, after: cvSaveAttempt(raw), anchor });
      }
    },
  });
};
