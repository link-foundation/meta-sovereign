import { access, mkdir, readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { acquireStoreLock } from '../storage/store-lock.js';
import { assignmentVacancyUrl } from '../assignments/validation.js';
import { isBrowserIdleTimeoutMs, jobsFailure } from './options.js';
import { HH_RESUMES_URL } from './resume-list.js';
import { hhSearchBase } from './search-url.js';
import { cvDraftSelectors } from './cv-watch-document.js';

const sessionMetadata = (profileDir) =>
  path.join(profileDir, '.browser-commander-session.json');

export const hasRetainedBrowser = (profileDir) =>
  access(sessionMetadata(profileDir)).then(
    () => true,
    (error) => {
      if (error.code === 'ENOENT') {
        return false;
      }
      throw error;
    }
  );

const savedIdleTimeout = async (profileDir) => {
  const data = await readFile(sessionMetadata(profileDir), 'utf8').catch(
    (error) => {
      if (error.code !== 'ENOENT') {
        throw error;
      }
      return '';
    }
  );
  try {
    const { idleTimeoutMs } = JSON.parse(data) ?? {};
    if (isBrowserIdleTimeoutMs(idleTimeoutMs)) {
      return idleTimeoutMs;
    }
  } catch {
    // The browser driver validates and recovers stale metadata.
  }
  return undefined;
};

const claim = async (profileDir) => {
  await mkdir(profileDir, { recursive: true, mode: 0o700 });
  try {
    return await acquireStoreLock(await realpath(profileDir), {
      exclusive: true,
    });
  } catch (error) {
    if (error.code === 'STORE_LOCKED') {
      throw jobsFailure('busy', 'Another operation owns this HeadHunter slot.');
    }
    throw error;
  }
};

const blankTabs = ['about:blank', 'chrome://newtab/', 'chrome://whats-new/'];
const isSearchPage = (url) => {
  if (blankTabs.includes(url)) {
    return true;
  }
  try {
    return Boolean(hhSearchBase(url));
  } catch {
    return false;
  }
};

const isVacancyPage = (url) => {
  try {
    return assignmentVacancyUrl(url) === url;
  } catch {
    return false;
  }
};

const hasOwnerDialog = (resumeDraft) => {
  const dialogs =
    'dialog[open], [role="dialog"], [data-qa="modal-overlay"], textarea, [contenteditable="true"], [data-qa="account-login-form"], [data-qa="captcha"], iframe[src*="captcha"], input[name="captcha"], input[data-qa="account-captcha-input"], input[name="captchaText"], .smart-captcha, .g-recaptcha, .h-captcha';
  const selector = resumeDraft
    ? [dialogs, resumeDraft.known, resumeDraft.editable].join(',')
    : dialogs;
  return [...globalThis.document.querySelectorAll(selector)].some((node) => {
    if (!node.getClientRects().length) {
      return false;
    }
    const visibility = globalThis.getComputedStyle(node).visibility;
    return visibility !== 'hidden' && visibility !== 'collapse';
  });
};

const canReplaceReadPage = async (page, resumeExport = false) => {
  const url = page.url();
  const resumePage =
    url === HH_RESUMES_URL ||
    (resumeExport && /^https:\/\/hh\.ru\/resume\/[a-zA-Z\d_-]+$/u.test(url));
  const replaceable = resumeExport
    ? resumePage
    : resumePage || isSearchPage(url) || isVacancyPage(url);
  if (!replaceable) {
    return false;
  }
  try {
    const busy = await page.evaluate(
      hasOwnerDialog,
      resumePage ? cvDraftSelectors : null
    );
    return busy === false && page.url() === url;
  } catch {
    return false;
  }
};

const allReplaceable = async (tabs, signal, resumeExport) => {
  const deadline = globalThis.AbortSignal.any(
    [signal, globalThis.AbortSignal.timeout(3000)].filter(Boolean)
  );
  if (deadline.aborted) {
    return false;
  }
  let interrupted;
  const stopped = new Promise((resolve) => {
    interrupted = () => resolve(false);
    deadline.addEventListener('abort', interrupted, { once: true });
  });
  try {
    return await Promise.race([
      stopped,
      Promise.all(
        tabs.map((tab) => canReplaceReadPage(tab, resumeExport))
      ).then((checks) => checks.every(Boolean)),
    ]);
  } finally {
    deadline.removeEventListener('abort', interrupted);
  }
};

export const canReturnToJobRead = async (page) =>
  !blankTabs.includes(page.url()) &&
  (await allReplaceable([page])) &&
  !blankTabs.includes(page.url());

const closeReusedReader = async (session, admittedTabs, resumeExport) => {
  const { page } = session;
  const context = page.context?.();
  const tabs = context?.pages() ?? [];
  const sameTabs = () => {
    const current = context.pages();
    return (
      current.length === tabs.length &&
      current.every((tab) => tabs.includes(tab))
    );
  };
  if (
    !tabs.includes(page) ||
    (resumeExport && tabs.length !== 1) ||
    tabs.some((tab) => !admittedTabs.includes(tab)) ||
    !(await allReplaceable(tabs, undefined, resumeExport)) ||
    !sameTabs()
  ) {
    return session.detach();
  }
  return session.close();
};

const closeReadSession = (
  session,
  { preserve, readOnly, resumeExport, admittedTabs }
) => {
  if (preserve) {
    return session.detach();
  }
  return session.reused && (readOnly || resumeExport)
    ? closeReusedReader(session, admittedTabs, resumeExport)
    : session.close();
};

const checkVisibility = (session, requireVisible) => {
  if (requireVisible && session.policy?.headless === true) {
    throw jobsFailure(
      'login-retained-headless',
      'A headless browser already uses this HeadHunter slot.'
    );
  }
};

const checkTabs = async (session, retention, signal) => {
  if (!session.reused && !retention?.singleTab) {
    return;
  }
  const { page } = session;
  const otherPages = (page.context?.()?.pages() ?? []).filter(
    (tab) => tab !== page
  );
  const shouldCloseOthers = !retention || retention.singleTab;
  const affected = [
    ...(session.reused ? [page] : []),
    ...(shouldCloseOthers ? otherPages : []),
  ];
  const available = await allReplaceable(affected, signal);
  signal?.throwIfAborted();
  if (!available) {
    throw jobsFailure(
      'browser-in-use',
      'Finish any active form or verification and return to a HeadHunter vacancy, search or résumé list, or choose another slot.'
    );
  }
  if (retention?.singleTab) {
    await Promise.all(otherPages.map((tab) => tab.close()));
  }
  return [page, ...otherPages];
};

export const retainJobReadBrowser = (slot, retention) => async (session) => {
  const headless = session.policy?.headless;
  if (
    !session.detach ||
    session.page?.isClosed?.() ||
    typeof headless !== 'boolean'
  ) {
    throw jobsFailure(
      'browser-retention',
      'The retained HeadHunter browser could not be confirmed.'
    );
  }
  await session.detach();
  return {
    browser: {
      state: 'retained',
      slot,
      idleTimeoutMs: retention.idleMs,
      headless,
    },
  };
};

/** Hold the account profile until the active browser controller settles. */
export const openJobBrowserSlot = async (
  open,
  {
    profileDir,
    retention,
    retryableClose = false,
    requireVisible,
    readOnly,
    resumeExport,
    ...options
  }
) => {
  options.signal?.throwIfAborted();
  const lease = await claim(profileDir);
  try {
    options.signal?.throwIfAborted();
    const existingIdleMs = requireVisible
      ? await savedIdleTimeout(profileDir)
      : undefined;
    const persistent = Boolean(
      retention ||
      options.persistent ||
      existingIdleMs ||
      (await hasRetainedBrowser(profileDir))
    );
    const idleMs =
      retention?.idleMs ?? existingIdleMs ?? options.idleMs ?? 30 * 60000;
    const session = await open({
      ...options,
      profileDir,
      ...(persistent && {
        persistent,
        idleMs,
      }),
    });
    let admittedTabs;
    try {
      checkVisibility(session, requireVisible);
      admittedTabs = await checkTabs(session, retention, options.signal);
    } catch (error) {
      await (session.reused ? session.detach() : session.close());
      throw error;
    }
    let release;
    const finish = (action, keepLeaseOnFailure = false) => {
      release ??= Promise.resolve()
        .then(action)
        .then(lease.release, (error) => {
          if (keepLeaseOnFailure) {
            // Held workflows can retry cleanup on the same live session.
            release = undefined;
          } else {
            lease.release();
          }
          throw error;
        });
      return release;
    };
    const preserve = session.reused && Boolean(retention);
    return {
      ...session,
      ...(persistent && { idleMs }),
      close: () =>
        finish(
          () =>
            closeReadSession(session, {
              preserve,
              readOnly,
              resumeExport,
              admittedTabs,
            }),
          retryableClose
        ),
      ...(session.detach && {
        ...(retryableClose && {
          handoff: () => finish(() => session.detach(), true),
        }),
        detach: () =>
          finish(async () => {
            try {
              await session.detach();
              options.signal?.throwIfAborted();
            } catch (error) {
              if (!preserve) {
                await session.close();
              }
              throw error;
            }
          }),
      }),
    };
  } catch (error) {
    lease.release();
    throw error;
  }
};
