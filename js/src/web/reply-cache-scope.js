import { pickSnapshotDriver } from '../storage/browser-store.js';
import { getLocalStorage } from '../storage/local-storage.js';
import { normalizeServerOrigin } from './server-origin.js';

const LAST_AUTOMATIC_ORIGIN = 'metaSovereignReplyModelAutomaticOrigin';

export const replyCacheDriver = (
  { discovered, selectedOrigin, suffix },
  storage = getLocalStorage()
) => {
  let origin = discovered?.origin ?? selectedOrigin;
  if (!selectedOrigin) {
    try {
      if (origin) {
        storage?.setItem(LAST_AUTOMATIC_ORIGIN, origin);
      } else {
        origin = normalizeServerOrigin(storage?.getItem(LAST_AUTOMATIC_ORIGIN));
      }
    } catch {
      // Storage denial does not stop caching under a known server origin.
    }
  }
  // The legacy, unscoped root has no trustworthy source identity. The next
  // connection rebuilds its derived index from the selected workspace.
  return origin
    ? pickSnapshotDriver(
        `meta-sovereign:reply-model${suffix}:${encodeURIComponent(origin)}`
      )
    : null;
};
