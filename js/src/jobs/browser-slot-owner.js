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

const isSearchPage = (page) => {
  const url = page.url();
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

const checkTabs = async (session, retention) => {
  if (!session.reused && !retention?.singleTab) {
    return;
  }
  const { page } = session;
  const otherPages = (page.context?.()?.pages() ?? []).filter(
    (tab) => tab !== page
  );
  const shouldCloseOthers = !retention || retention.singleTab;
  if (
    (session.reused && !isSearchPage(page)) ||
    (shouldCloseOthers && otherPages.some((tab) => !isSearchPage(tab)))
  ) {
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
      await checkTabs(session, retention);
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
