import { access, mkdir, realpath } from 'node:fs/promises';
import path from 'node:path';
import { acquireStoreLock } from '../storage/store-lock.js';
import { jobsFailure } from './options.js';
import { hhSearchBase } from './search-url.js';

export const hasRetainedBrowser = (profileDir) =>
  access(path.join(profileDir, '.browser-commander-session.json')).then(
    () => true,
    (error) => {
      if (error.code === 'ENOENT') {
        return false;
      }
      throw error;
    }
  );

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

const isSearchPage = (url) => {
  if (
    ['about:blank', 'chrome://newtab/', 'chrome://whats-new/'].includes(url)
  ) {
    return true;
  }
  try {
    return Boolean(hhSearchBase(url));
  } catch {
    return false;
  }
};

const hasOwnerDialog = () =>
  Array.from(
    globalThis.document.querySelectorAll(
      'dialog[open], [role="dialog"], [data-qa="modal-overlay"], textarea, [contenteditable="true"], [data-qa="account-login-form"], [data-qa="captcha"], iframe[src*="captcha"], input[name="captcha"], input[data-qa="account-captcha-input"], input[name="captchaText"], .smart-captcha, .g-recaptcha, .h-captcha'
    )
  ).some((node) => {
    if (!node.getClientRects().length) {
      return false;
    }
    const visibility = globalThis.getComputedStyle(node).visibility;
    return visibility !== 'hidden' && visibility !== 'collapse';
  });

const canReplaceSearchPage = async (page) => {
  const url = page.url();
  if (!isSearchPage(url)) {
    return false;
  }
  try {
    const busy = await page.evaluate(hasOwnerDialog);
    return busy === false && page.url() === url;
  } catch {
    return false;
  }
};

const allReplaceable = async (tabs, signal) => {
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
      Promise.all(tabs.map(canReplaceSearchPage)).then((checks) =>
        checks.every(Boolean)
      ),
    ]);
  } finally {
    deadline.removeEventListener('abort', interrupted);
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
      'Return this slot to the HeadHunter search tab or choose another slot.'
    );
  }
  if (retention?.singleTab) {
    await Promise.all(otherPages.map((tab) => tab.close()));
  }
};

/** Hold the account profile until the active browser controller settles. */
export const openJobBrowserSlot = async (
  open,
  { profileDir, retention, ...options }
) => {
  options.signal?.throwIfAborted();
  const lease = await claim(profileDir);
  try {
    options.signal?.throwIfAborted();
    const persistent = Boolean(
      retention || options.persistent || (await hasRetainedBrowser(profileDir))
    );
    const session = await open({
      ...options,
      profileDir,
      ...(persistent && {
        persistent,
        idleMs: retention?.idleMs ?? options.idleMs ?? 30 * 60000,
      }),
    });
    try {
      await checkTabs(session, retention, options.signal);
    } catch (error) {
      await (session.reused ? session.detach() : session.close());
      throw error;
    }
    let release;
    const finish = (action) =>
      (release ??= Promise.resolve().then(action).finally(lease.release));
    return {
      ...session,
      close: () => finish(() => session.close()),
      ...(session.detach && {
        detach: () =>
          finish(async () => {
            try {
              await session.detach();
              options.signal?.throwIfAborted();
            } catch (error) {
              await session.close();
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
