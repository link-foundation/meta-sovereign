import { realpath } from 'node:fs/promises';
import { openBrowserSession } from '../cv/browser.js';
import { attachCvWatchBrowser } from './cv-watch-browser.js';
import { jobBrowserProfile } from './browser-profile.js';
import { defaultStoreDir } from '../storage/app-directory.js';
import { jobsFailure } from './options.js';
import { withHhAliasEditor } from './cv-experience-browser.js';
import {
  hasRetainedBrowser,
  openJobBrowserSlot,
} from './browser-slot-owner.js';

const existingProfile = async (directory) => {
  try {
    return await realpath(directory);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
    return directory;
  }
};

/** Readers, held forms and connect-only CV work share the same named account. */
export const jobBrowserDependencies = (input) => {
  const open = input.openSession ?? openBrowserSession;
  const storeDir = input.storeDir ?? defaultStoreDir();
  const profile = (browserSlot) =>
    jobBrowserProfile({
      storeDir,
      browserSlot,
    });
  const attach = async (options) => {
    const profileDir =
      options.profileDir ?? (await profile(options.browserSlot));
    if (options.sourceBrowserSlot) {
      const sourceDir = await profile(options.sourceBrowserSlot);
      const [source, editor] = await Promise.all([
        existingProfile(sourceDir),
        existingProfile(profileDir),
      ]);
      if (source === editor) {
        throw jobsFailure('cv-browser', 'Select a separate HH editor profile.');
      }
    }
    return attachCvWatchBrowser({ ...options, profileDir });
  };
  return {
    ...input,
    storeDir,
    openSession: async (options) => {
      if (options.platform !== 'hh') {
        return open(options);
      }
      const browser = {
        ...options,
        profileDir: options.profileDir ?? (await profile(options.slot)),
      };
      return input.openSession &&
        !options.retention &&
        !options.persistent &&
        !(await hasRetainedBrowser(browser.profileDir))
        ? open(browser)
        : openJobBrowserSlot(open, browser);
    },
    cvWatch: { attach, ...input.cvWatch },
    cvPrepare: {
      attach,
      openEditor: (options) => withHhAliasEditor({ ...options, storeDir }),
      ...input.cvPrepare,
    },
  };
};
