import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { randomUUID } from 'node:crypto';
import { startServer } from '../src/server/index.js';
import { encodeWire, LINO_TEXT } from '../src/transport/lino.js';
import { cvAliasAuditFor } from '../src/jobs/cv-alias-audit.js';
import { cvPrepareFixture } from '../../experiments/issue-56/cv-prepare-fixture.mjs';

const startAuditHost = (fixture, cvAliasAudit) =>
  startServer({
    port: 0,
    tls: false,
    store: fixture.store,
    storeDir: fixture.artifactRoot,
    enableHandlers: false,
    enableSync: false,
    telegramAccount: false,
    log: null,
    automations: { scheduler: false },
    vacancies: {
      ...fixture.routeOptions.service,
      cvAliasAudit,
      readResumeExports: () => assert.fail('Unexpected provider export'),
    },
  });

const reviewId = 'jobs-cv-technology-review:jobs';
const addSpelling = async (fixture) => {
  const vacancy = fixture.rows.find(({ id }) =>
    id.startsWith('assignment-vacancy:')
  );
  await fixture.store.put({
    ...vacancy,
    skills: [...vacancy.skills, 'POSTGRES'],
  });
};

const waitForReplan = async (fixture) => {
  for (let attempt = 0; attempt < 40; attempt++) {
    const { review } = await fixture.store.get(reviewId);
    if (review.replannedFrom) {
      return review;
    }
    await delay(25);
  }
  assert.fail('The server did not rebuild the stale review');
};

const startFixture = async (t, options) => {
  const fixture = await cvPrepareFixture();
  const server = await startAuditHost(fixture, options).catch(async (error) => {
    await fixture.close();
    throw error;
  });
  t.after(async () => {
    await server.close().finally(() => fixture.close());
  });
  return { fixture, server };
};

test(
  'an opt-in server audits new vacancy evidence and retains the exact private CV pair',
  { timeout: 5000 },
  async (t) => {
    const { fixture: f } = await startFixture(t, {
      browserSlot: 'jobs',
      everyMs: 25,
    });
    assert.equal(
      (await f.store.get(reviewId)).review.fingerprint,
      f.review.fingerprint
    );
    await addSpelling(f);
    const review = await waitForReplan(f);
    assert.equal(review.replannedFrom, f.review.fingerprint);
    assert.equal(review.status, 'draft');
    assert.deepEqual(review.selected, []);
    assert.deepEqual(review.sources, f.review.sources);
    const rebuiltFingerprint = review.fingerprint;
    await delay(75);
    assert.equal(
      (await f.store.get(reviewId)).review.fingerprint,
      rebuiltFingerprint
    );
    assert.deepEqual(f.calls, { attached: 0, detached: 0, prepared: 0 });
  }
);

test(
  'the server leaves standalone alias audits inactive without an enabled slot',
  { timeout: 5000 },
  async (t) => {
    const { fixture: f } = await startFixture(t, null);
    await addSpelling(f);
    await delay(100);
    assert.deepEqual((await f.store.get(reviewId)).review, f.review);
    assert.deepEqual(f.calls, { attached: 0, detached: 0, prepared: 0 });
  }
);

test(
  'an exact server slot waits for an unlocked workspace before auditing',
  { timeout: 5000 },
  async (t) => {
    const { fixture: f, server } = await startFixture(t, {
      browserSlot: 'jobs',
      everyMs: 25,
    });
    const passcode = async (action, body) => {
      const response = await fetch(
        `http://127.0.0.1:${server.port}/api/passcode/${action}`,
        {
          method: 'POST',
          headers: { 'content-type': LINO_TEXT, accept: LINO_TEXT },
          body: encodeWire(body, LINO_TEXT),
        }
      );
      assert.equal(response.status, 200);
      await response.text();
    };
    const secret = randomUUID();
    await passcode('set', { passcode: secret });
    await passcode('lock', {});
    await addSpelling(f);
    await delay(100);
    assert.deepEqual((await f.store.get(reviewId)).review, f.review);
    await passcode('unlock', { passcode: secret });
    assert.equal((await waitForReplan(f)).replannedFrom, f.review.fingerprint);
  }
);

test(
  'stopping the alias audit drains the active check and drops its pending replan',
  { timeout: 5000 },
  async () => {
    const later = [];
    const checking = Promise.withResolvers();
    const evidence = Promise.withResolvers();
    const audit = cvAliasAuditFor({
      config: { browserSlot: 'jobs', everyMs: 25 },
      getService: () => ({
        'technology-review-stored': () => ({
          review: { fingerprint: 'review' },
        }),
        'technology-review-evidence': () => {
          checking.resolve();
          return evidence.promise;
        },
        'technology-review-replan': () => assert.fail('Unexpected replan'),
      }),
      allowed: () => true,
      log: assert.fail,
      later,
    });
    later[0]();
    await checking.promise;
    const drained = audit.stop();
    assert.equal(
      await Promise.race([drained, Promise.resolve('pending')]),
      'pending'
    );
    evidence.resolve({ state: 'stale' });
    await drained;
  }
);
