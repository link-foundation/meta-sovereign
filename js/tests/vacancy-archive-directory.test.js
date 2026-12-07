import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createVacancyService } from '../src/jobs/service.js';
import { createMemoryStore } from '../src/storage/universal.js';
import { createVacancyCommands } from '../src/cli/vacancy-commands.js';
import { observeVacancyApplication } from '../src/assignments/vacancy-application.js';
import { currentVacancySnapshot } from '../src/assignments/vacancy.js';
import { decodeWire, LINO_BINARY, LINO_TEXT } from '../src/transport/lino.js';
import { withRoutes, wirePost } from './helpers/vacancy-routes.mjs';
import {
  vacancySnapshotFixture,
  vacancyUrl,
} from '../../experiments/issue-56/vacancy-fixture.mjs';
import {
  legacyNotation,
  legacyVacancy,
} from '../../experiments/issue-56/vacancy-legacy-fixture.mjs';

const setup = async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'meta-vacancy-archive-'));
  t.after(() => rm(root, { force: true, recursive: true }));
  const vacancyCacheDir = join(root, 'archive');
  const store = createMemoryStore();
  const open = (options = {}) => {
    const service = createVacancyService({
      store,
      vacancyCacheDir,
      readVacancy: async () => vacancySnapshotFixture(),
      ...options,
    });
    t.after(() => service.stop());
    return service;
  };
  return { root, vacancyCacheDir, store, open };
};
const collect = { url: vacancyUrl };

test(
  'configured vacancy directory owns new descriptions and read-only recovery',
  { timeout: 5000 },
  async (t) => {
    const { vacancyCacheDir, store, open } = await setup(t);
    const original = open();
    assert.deepEqual((await original.stored()).entries, []);
    await assert.rejects(stat(vacancyCacheDir), { code: 'ENOENT' });
    const collected = await original.collect(collect);
    assert.equal(await store.get(collected.id), null);
    const records = join(vacancyCacheDir, '.meta-sovereign-vacancies');
    const files = await readdir(records);
    assert.equal(
      files.some((name) => name.endsWith('.lino')),
      true
    );
    if (process.platform !== 'win32') {
      const file = files.find((name) => name.endsWith('.lino'));
      assert.equal((await stat(join(records, file))).mode & 0o077, 0);
    }
    await original.stop();
    const reopened = open({
      store: createMemoryStore(),
      readVacancy: () => assert.fail('cached reads must not use a provider'),
    });
    assert.equal((await reopened.stored()).entries[0].id, collected.id);
    assert.deepEqual(await reopened.collect(collect), collected);
  }
);

test(
  'old workspace snapshots stay readable and archive refreshes preserve application delivery',
  { timeout: 5000 },
  async (t) => {
    const { store, open } = await setup(t);
    const prior = createVacancyService({
      store,
      readVacancy: async () => vacancySnapshotFixture(),
    });
    t.after(() => prior.stop());
    const initial = await prior.collect(collect);
    await prior.stop();
    const newDescription = 'Fresh private vacancy description.';
    const nativeRead = Promise.withResolvers();
    const nativeRelease = Promise.withResolvers();
    const service = open({
      readVacancy: async () => {
        nativeRead.resolve();
        await nativeRelease.promise;
        return {
          ...vacancySnapshotFixture(),
          description: newDescription,
        };
      },
    });
    assert.equal((await service.stored()).entries.length, 1);
    const delivery = {
      url: vacancyUrl,
      options: {},
      state: 'delivered',
      delivery: 'provider-confirmed',
      page: { bound: true, delivered: true },
    };
    const refresh = service.collect({ ...collect, refresh: true });
    await nativeRead.promise;
    try {
      await observeVacancyApplication(store, delivery, () =>
        Date.parse('2026-11-18T09:00:00.000Z')
      );
    } finally {
      nativeRelease.resolve();
    }
    const latest = await refresh;
    assert.equal(latest.description, newDescription);
    assert.equal(latest.status, 'applied');
    assert.equal(latest.appliedAt, '2026-11-18T09:00:00.000Z');
    assert.equal((await store.get(initial.id)).status, 'encountered');
    assert.equal(
      (await currentVacancySnapshot(store, vacancyUrl)).description,
      newDescription
    );
    assert.equal((await service.stored()).entries.length, 1);
  }
);

test(
  'CLI resolves its cache directory before opening a workspace and reads legacy files there',
  { timeout: 5000 },
  async (t) => {
    const { root, store } = await setup(t);
    const config = join(root, 'workspace.lenv');
    await writeFile(config, 'vacancyCacheDir: .\n');
    await writeFile(join(root, '123.lino'), legacyNotation(legacyVacancy()));
    const commands = createVacancyCommands({
      openStore: async () => store,
      applicationConfiguration: { cwd: root, env: {} },
    });
    const output = [];
    assert.equal(
      await commands['vacancies-stored']({ configuration: config }, (line) =>
        output.push(decodeWire(line))
      ),
      0
    );
    assert.equal(output[0].entries[0].url, vacancyUrl);
    assert.equal((await store.query()).length, 0);
    const archive = join(root, '.meta-sovereign-vacancies');
    const originals = (await readdir(archive)).filter((name) =>
      name.startsWith('vacancy-legacy-')
    );
    assert.equal(originals.length, 1);
    const original = decodeWire(await readFile(join(archive, originals[0])));
    assert.equal(original.text, legacyNotation(legacyVacancy()));
    assert.equal(original.complete, true);
    const refuse = createVacancyCommands({
      openStore: () => assert.fail('invalid path must not open the workspace'),
    });
    await assert.rejects(
      refuse['vacancies-stored']({ 'vacancy-cache-dir': true }, () => {}),
      /requires a directory/u
    );
  }
);

for (const media of [LINO_TEXT, LINO_BINARY]) {
  test(
    `configured private archive uses ${media} and ignores request host paths`,
    { timeout: 5000 },
    async (t) => {
      const { root, vacancyCacheDir, store, open } = await setup(t);
      const redirected = join(root, 'request-selected');
      await withRoutes(
        async (base) => {
          const response = await wirePost(
            base,
            'collect',
            { ...collect, vacancyCacheDir: redirected },
            media
          );
          assert.equal(response.status, 200);
          assert.equal(response.value.url, vacancyUrl);
          assert.equal(await store.get(response.value.id), null);
          await assert.rejects(stat(redirected), { code: 'ENOENT' });
        },
        { store, service: { vacancyCacheDir } }
      );
      await withRoutes(
        async (base, calls) => {
          const params = new URLSearchParams({ vacancyCacheDir: redirected });
          const response = await fetch(
            `${base}/api/vacancies/stored?${params}`,
            { headers: { accept: media } }
          );
          assert.equal(response.status, 200);
          const result = decodeWire(
            await response.arrayBuffer(),
            response.headers.get('content-type')
          );
          assert.equal(
            result.entries[0].description,
            vacancySnapshotFixture().description
          );
          assert.deepEqual(calls, []);
        },
        { service: { vacancyCacheDir } }
      );
      assert.equal((await open().stored()).entries.length, 1);
    }
  );
}
