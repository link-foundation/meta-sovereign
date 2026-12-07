import { randomUUID } from 'node:crypto';
import {
  readCvEditorDocument,
  observeCvEditorDocument,
} from './cv-watch-document.js';
import { cvWatchUrl } from './cv-watch-browser.js';
import { traceCvWatch } from './cv-watch-trace.js';
import {
  confirmedCvWorkplaceIds,
  readCvWorkplaceListDocument,
} from './cv-workplace-created.js';

const openingWorkplace = ({ source, target, ids }, current) => {
  if (source !== current || source === target || typeof target !== 'string') {
    return;
  }
  try {
    const list = cvWatchUrl(source);
    const editor = cvWatchUrl(target);
    if (
      !/^\/profile\/edit\/experience\/?$/u.test(list.pathname) ||
      editor.pathname !== list.pathname ||
      editor.hash ||
      editor.searchParams.getAll('resumeFrom').length !== 1 ||
      !/^[a-zA-Z\d_-]{1,100}$/u.test(editor.searchParams.get('resumeFrom')) ||
      editor.searchParams.getAll('hhtmFrom').length > 1 ||
      [...editor.searchParams].some(
        ([key, value]) =>
          key !== 'resumeFrom' && (key !== 'hhtmFrom' || value !== 'resume')
      ) ||
      (list.searchParams.has('resumeFrom') &&
        list.searchParams.get('resumeFrom') !==
          editor.searchParams.get('resumeFrom'))
    ) {
      return;
    }
    return {
      source,
      target,
      ids: confirmedCvWorkplaceIds(ids),
      deadline: globalThis.performance.now() + 15000,
    };
  } catch {
    return;
  }
};

/** One existing main frame. Stop removes native listeners and drains bindings. */
export const monitorCvSaves = async ({
  page,
  receive,
  failed,
  identityKey,
}) => {
  const binding = `__cv_save_${randomUUID().replaceAll('-', '')}`;
  let stopped = false;
  let opening;
  const pending = new Set();
  const readList = identityKey
    ? 'undefined'
    : readCvWorkplaceListDocument.toString();
  const content = (arrival) =>
    `(${observeCvEditorDocument.toString()})(${readCvEditorDocument.toString()},${JSON.stringify(binding)},${JSON.stringify(identityKey)},${readList},${JSON.stringify(arrival)});`;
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
      const pendingOpening = opening;
      opening = undefined;
      const current = cvWatchUrl(page.url()).href;
      const remaining = pendingOpening
        ? pendingOpening.deadline - globalThis.performance.now()
        : 0;
      const arrival =
        remaining > 0 && current === pendingOpening.target
          ? { ...pendingOpening, remaining }
          : undefined;
      if (pendingOpening) {
        traceCvWatch('workplace-creation-arrival', {
          matched: Boolean(arrival),
        });
      }
      await page.evaluate(content(arrival));
    });
  const stop = async () => {
    stopped = true;
    opening = undefined;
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
      opening = undefined;
      return run(() => failed({ code: 'jobs-cv-limit' }));
    }
    if (value?.event === 'workplace-creation-started') {
      opening = identityKey
        ? undefined
        : openingWorkplace(value, source.frame.url());
      traceCvWatch('workplace-creation-handoff', {
        accepted: Boolean(opening),
      });
      return;
    }
    if (value?.event === 'workplace-creation-dismissed') {
      opening = undefined;
      return;
    }
    if (value?.event === 'workplace-opened') {
      opening = undefined;
    }
    // receive invalidates in-flight verification synchronously before any await.
    return run(() => receive(value, source.frame.url()));
  });
  page.on('domcontentloaded', install);
  try {
    cvWatchUrl(page.url());
    await page.evaluate(content());
    return { stop };
  } catch (error) {
    await stop();
    throw error;
  }
};
