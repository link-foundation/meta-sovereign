import { createMemoryStore } from '../../js/src/storage/universal.js';
import { openChatApp } from '../../js/tests/helpers/e2e-chat.mjs';
import { verifyQuestionLegacyProfile } from '../../js/tests/helpers/e2e-question-legacy-profile.mjs';
import { traceBrowserDetails } from '../../js/tests/helpers/e2e-input-trace.mjs';
import {
  TUTORIAL_STORAGE_KEY,
  TUTORIAL_VERSION,
} from '../../js/src/web/tutorial.js';

const store = createMemoryStore();
const { page, base, finish } = await openChatApp('legacy-profile', { store });
await page.addInitScript(
  ({ key, value }) => globalThis.localStorage.setItem(key, value),
  {
    key: TUTORIAL_STORAGE_KEY,
    value: JSON.stringify({ off: true, v: TUTORIAL_VERSION }),
  }
);
const trace = process.argv.includes('--trace-disclosures');
if (trace) {
  await traceBrowserDetails(page, '[data-question-controls]');
}
await finish(async () => {
  try {
    await verifyQuestionLegacyProfile({ page, base, store });
  } finally {
    if (trace) {
      const entries = await page.evaluate(() => globalThis.browserDetailsTrace);
      console.log('[legacy-disclosures]', JSON.stringify(entries));
    }
  }
});
