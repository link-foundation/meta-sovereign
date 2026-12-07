import assert from 'node:assert/strict';
import { webkit } from 'playwright';
import { startSnapshotFixture } from '../../js/tests/helpers/browser-storage-fixture.mjs';
import { waitForBrowserValue } from '../../js/tests/helpers/browser-value.mjs';

const barrier = process.env.BROWSER_STORAGE_BARRIER ?? 'none';
assert.ok(
  ['none', 'writer-query', 'reader-query', 'storage'].includes(barrier)
);
const fixture = await startSnapshotFixture();
let browser;
try {
  browser = await webkit.launch();
  const context = await browser.newContext();
  const tabs = [await context.newPage(), await context.newPage()];
  await Promise.all(tabs.map((tab) => tab.goto(fixture.url)));
  // Reuse two live tabs and a fresh root per trial. Each payload has one record.
  for (let trial = 0; trial < 8; trial += 1) {
    const key = `lock-probe-${trial}`;
    const name = `meta-sovereign:snapshot:${key}`;
    await Promise.all(
      tabs.map((tab) =>
        tab.evaluate((key) => globalThis.localStorage.getItem(key), key)
      )
    );
    const first = tabs[0].evaluate(
      ({ key, name, barrier }) =>
        globalThis.navigator.locks.request(name, async () => {
          await new Promise((resolve) => {
            globalThis.releaseFirstWrite = resolve;
          });
          globalThis.localStorage.setItem(key, 'first');
          if (barrier === 'storage') {
            await globalThis.navigator.storage.persisted();
          } else if (barrier === 'writer-query') {
            await globalThis.navigator.locks.query();
          }
        }),
      { key, name, barrier }
    );
    // Both promises remain observed if the gated setup fails.
    const firstSettled = Promise.allSettled([first]);
    let secondSettled;
    try {
      await waitForBrowserValue(
        tabs[0],
        () => typeof globalThis.releaseFirstWrite === 'function',
        null
      );
      secondSettled = Promise.allSettled([
        tabs[1].evaluate(
          ({ key, name, barrier }) =>
            globalThis.navigator.locks.request(name, async () => {
              if (barrier === 'storage') {
                await globalThis.navigator.storage.persisted();
              } else if (barrier === 'reader-query') {
                await globalThis.navigator.locks.query();
              }
              const before = globalThis.localStorage.getItem(key);
              globalThis.localStorage.setItem(key, 'second');
              return before;
            }),
          { key, name, barrier }
        ),
      ]);
      await waitForBrowserValue(
        tabs[0],
        async (name) =>
          (await globalThis.navigator.locks.query()).pending.some(
            (lock) => lock.name === name
          ),
        name
      );
    } finally {
      await tabs[0].evaluate(() => {
        globalThis.releaseFirstWrite?.();
        delete globalThis.releaseFirstWrite;
      });
      await firstSettled;
    }
    assert.deepEqual(await firstSettled, [
      { status: 'fulfilled', value: undefined },
    ]);
    const [second] = await secondSettled;
    console.log(JSON.stringify({ barrier, trial, previous: second.value }));
    assert.deepEqual(second, { status: 'fulfilled', value: 'first' });
  }
} finally {
  try {
    await browser?.close();
  } finally {
    await fixture.close();
  }
}
