import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { searchBackoffFixture } from '../../experiments/issue-56/vacancy-search-backoff-fixture.mjs';

const discovery = { discoveryBudgetMs: 120000 };

test('owned discovery recovers from two blank documents without advancing the search', async () => {
  const fixture = searchBackoffFixture();
  const result = await fixture.read(discovery);
  assert.equal(result.url, fixture.url);
  assert.equal(result.page, 0);
  assert.equal(result.nextPage, null);
  assert.deepEqual(fixture.reloadAt, [20000, 60000]);
  assert.deepEqual(fixture.lifecycle(), { opened: 1, closed: 1 });
});

test('the discovery reload interval stops growing at ten minutes', async () => {
  const fixture = searchBackoffFixture({ documents: 8 });
  await fixture.read({ discoveryBudgetMs: 2000000 });
  assert.deepEqual(
    fixture.reloadAt,
    [20000, 60000, 140000, 300000, 620000, 1220000, 1820000]
  );
});

test('a foreground search still reloads only once', async () => {
  const fixture = searchBackoffFixture();
  await assert.rejects(fixture.read({}), { code: 'jobs-search-unavailable' });
  assert.deepEqual(fixture.reloadAt, [20000]);
  assert.deepEqual(fixture.lifecycle(), { opened: 1, closed: 1 });
});

test('the remaining discovery deadline also bounds the owned browser', async () => {
  const fixture = searchBackoffFixture({ waited: () => delay(25) });
  await assert.rejects(fixture.read({ discoveryBudgetMs: 5 }), {
    code: 'assignment-vacancy-search-timeout',
  });
  assert.deepEqual(fixture.reloadAt, []);
  assert.deepEqual(fixture.lifecycle(), { opened: 1, closed: 1 });
});

test('owner Stop during the longer second wait closes the page and prevents another reload', async () => {
  const controller = new AbortController();
  const fixture = searchBackoffFixture({
    waited: (time) => {
      if (time >= 22500) {
        controller.abort();
      }
    },
  });
  await assert.rejects(
    fixture.read({ ...discovery, signal: controller.signal }),
    {
      code: 'assignment-stopped',
    }
  );
  assert.deepEqual(fixture.reloadAt, [20000]);
  assert.equal(fixture.now(), 22500);
  assert.deepEqual(fixture.lifecycle(), { opened: 1, closed: 1 });
});

test('a challenge or changed search during backoff refuses further reloads', async () => {
  for (const change of [
    { challenge: true },
    { url: 'https://hh.ru/search/vacancy?page=9' },
  ]) {
    const fixture = searchBackoffFixture({
      observe: (document, time, value) =>
        document === 2 && time >= 22500 ? { ...value, ...change } : value,
    });
    await assert.rejects(fixture.read(discovery), {
      code: 'jobs-search-unavailable',
    });
    assert.deepEqual(fixture.reloadAt, [20000]);
    assert.equal(fixture.now(), 22500);
  }
});

test('discovery gives a nonblank pending document only the ordinary hydration budget', async () => {
  const fixture = searchBackoffFixture({
    observe: (document, time, value) =>
      document === 2 && time >= 22500
        ? { ...value, blankDocument: undefined }
        : value,
  });
  await assert.rejects(fixture.read(discovery), {
    code: 'jobs-search-unavailable',
  });
  assert.deepEqual(fixture.reloadAt, [20000]);
  assert.equal(fixture.now(), 40000);
});
