import { decodeWire } from '../../src/transport/lino.js';
import { applicationResult } from '../../src/jobs/application-result.js';

const batchFields = (value) => {
  if (!value?.batch) {
    return {};
  }
  const { active, phase, currentUrl, delivered } = value.batch;
  return {
    batch: { active, phase, currentUrl, delivered },
    applicationState: value.application?.state,
  };
};

const resumeFields = (value) =>
  value?.page?.resumeChooser
    ? {
        revision: value.revision,
        resume: {
          menuOpen: value.page.resumeChooser.open,
          preferenceSource: value.resumePreference?.source,
          proofLanguage: value.resumeSelection?.languageProof?.language,
        },
      }
    : {};

/** Bounded synthetic-fixture diagnostics, printed only when its scenario fails. */
export const applicationBrowserResponses = (
  page,
  { batchStatus = false, applicationStatus = false } = {}
) => {
  const rows = [];
  const pending = new Set();
  const response = (received) => {
    const request = received.request();
    const path = new URL(received.url()).pathname;
    const mutation =
      request.method() === 'POST' &&
      path.startsWith('/api/vacancies/application-');
    if (
      !mutation &&
      !(batchStatus && path === '/api/vacancies/application-batch-status') &&
      !(applicationStatus && path === '/api/vacancies/application-status')
    ) {
      return;
    }
    const task = (async () => {
      const value = decodeWire(
        await received.body(),
        received.headers()['content-type']
      );
      const row = {
        operation: path.split('/').at(-1),
        status: received.status(),
        ok: value?.ok,
        code: value?.code ?? value?.error?.code,
        state: value?.state,
        active: value?.active,
        delivery: value?.delivery,
        ...batchFields(value),
        ...resumeFields(value),
      };
      if (mutation && value?.mode === 'hh-application-review') {
        try {
          const input = decodeWire(
            request.postDataBuffer(),
            request.headers()['content-type']
          );
          applicationResult(value, input);
          row.validReceipt = true;
        } catch (error) {
          row.validReceipt = false;
          row.validationCode = error.code;
        }
      }
      rows.push(row);
      if (rows.length > 32) {
        rows.shift();
      }
    })().catch((error) => {
      rows.push({ diagnosticError: error.message });
      if (rows.length > 32) {
        rows.shift();
      }
    });
    pending.add(task);
    void task.finally(() => pending.delete(task));
  };
  page.on('response', response);
  return {
    async stop() {
      page.off('response', response);
      await Promise.allSettled(pending);
      return rows;
    },
  };
};
