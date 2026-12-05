import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { LINO_TEXT } from '../../src/transport/lino.js';
import { wirePost } from './vacancy-routes.mjs';

/** Wait only for explicit lock refusals on the same owner-reviewed application. */
export const submitBatchApplication = async (base, api, expected) => {
  for (let attempt = 0; attempt < 100; attempt++) {
    const { application } = await api.vacancyApplicationBatchStatus({});
    const { url, browserSlot, requestId, revision } = application;
    assert.deepEqual(
      { url, browserSlot, requestId },
      {
        url: expected.url,
        browserSlot: expected.browserSlot,
        requestId: expected.requestId,
      }
    );
    const response = await wirePost(
      base,
      'application-continue',
      { url, browserSlot, requestId, revision, step: 'send', confirm: true },
      LINO_TEXT
    );
    if (response.status === 409 && response.value.code === 'jobs-busy') {
      await delay(100);
      continue;
    }
    assert.equal(response.status, 200, JSON.stringify(response.value));
    assert.equal(response.value.delivery, 'provider-confirmed');
    return response.value;
  }
  assert.fail('The application writer did not become available.');
};
