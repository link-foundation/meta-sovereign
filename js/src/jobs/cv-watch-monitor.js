import { randomUUID } from 'node:crypto';
import {
  readCvEditorDocument,
  observeCvEditorDocument,
} from './cv-watch-document.js';
import { cvWatchUrl } from './cv-watch-browser.js';
import { readCvWorkplaceListDocument } from './cv-workplace-created.js';

/** One existing main frame. Stop removes native listeners and drains bindings. */
export const monitorCvSaves = async ({
  page,
  receive,
  failed,
  identityKey,
}) => {
  const binding = `__cv_save_${randomUUID().replaceAll('-', '')}`;
  let stopped = false;
  const pending = new Set();
  const readList = identityKey
    ? 'undefined'
    : readCvWorkplaceListDocument.toString();
  const content = `(${observeCvEditorDocument.toString()})(${readCvEditorDocument.toString()},${JSON.stringify(binding)},${JSON.stringify(identityKey)},${readList});`;
  const run = (operation) => {
    if (stopped) {
      return Promise.resolve();
    }
    let task;
    try {
      task = Promise.resolve(operation()).catch(failed);
    } catch (error) {
      task = Promise.resolve(failed(error));
    }
    pending.add(task);
    void task.then(
      () => pending.delete(task),
      () => pending.delete(task)
    );
    return task;
  };
  const install = () =>
    run(async () => {
      cvWatchUrl(page.url());
      await page.evaluate(content);
    });
  const stop = async () => {
    stopped = true;
    page.off('domcontentloaded', install);
    await page
      .evaluate((name) => globalThis[`__cv_observer_${name}`]?.(), binding)
      .catch(() => {});
    await Promise.allSettled([...pending]);
  };
  await page.exposeBinding(binding, (source, value) => {
    if (stopped || source.page !== page || source.frame !== page.mainFrame()) {
      return;
    }
    if (pending.size >= 8 || JSON.stringify(value)?.length > 128 * 1024) {
      return run(() => failed({ code: 'jobs-cv-limit' }));
    }
    // receive invalidates in-flight verification synchronously before any await.
    return run(() => receive(value, source.frame.url()));
  });
  page.on('domcontentloaded', install);
  try {
    cvWatchUrl(page.url());
    await page.evaluate(content);
    return { stop };
  } catch (error) {
    await stop();
    throw error;
  }
};
