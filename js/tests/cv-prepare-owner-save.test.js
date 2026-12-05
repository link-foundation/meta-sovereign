import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { cvPrepareFixture } from '../../experiments/issue-56/cv-prepare-fixture.mjs';
import { createVacancyCommands } from '../src/cli/vacancy-commands.js';
import { decodeWire, LINO_BINARY, LINO_TEXT } from '../src/transport/lino.js';
import { withRoutes, wirePost } from './helpers/vacancy-routes.mjs';
import { cvPrepareResult } from '../src/jobs/cv-prepare-record.js';
import { observeCvPreparationSave } from '../src/jobs/cv-prepare-observation.js';

const setup = async (t, observeSave) => {
  const fixture = await cvPrepareFixture({ observeSave });
  t.after(() => fixture.close());
  fixture.prepare(async ({ phase, withPrepared }) => {
    await phase('preparing');
    return withPrepared({ raw: { kind: 'about' } });
  });
  return { ...fixture, input: { ...fixture.input, observeSave: true } };
};

test(
  'technology preparation can wait for an owner Save and report fresh native evidence',
  { timeout: 5000 },
  async (t) => {
    const ownerSave = Promise.withResolvers();
    const readback = Promise.withResolvers();
    const f = await setup(t, async ({ change, update, signal }) => {
      await update({ state: 'awaiting-save' });
      await Promise.race([
        ownerSave.promise,
        new Promise((resolve) =>
          signal.addEventListener('abort', resolve, { once: true })
        ),
      ]);
      signal.throwIfAborted();
      await update({ state: 'verifying' });
      return await Promise.race([
        readback.promise.then(() => ({
          state: 'saved',
          ownerSave: {
            savedAt: '2026-12-03T12:00:00Z',
            proposalRetained: true,
            exports: [{ hash: change.hash, sha256: 'a'.repeat(64) }],
          },
        })),
        new Promise((resolve) =>
          signal.addEventListener('abort', resolve, { once: true })
        ),
      ]);
    });
    const result = await f.service['cv-prepare'](f.input);
    assert.equal(result.preparation.state, 'awaiting-save');
    assert.equal(result.preparation.providerSaved, false);
    assert.deepEqual(await f.service['cv-prepare'](f.input), result);
    await assert.rejects(
      f.service['cv-prepare']({ ...f.input, observeSave: false }),
      { code: 'jobs-cv-conflict' }
    );
    assert.equal(f.calls.attached, 1);
    ownerSave.resolve();
    readback.resolve();
    const saved = await f.service['cv-prepare-drain'](f.input);
    assert.equal(saved.preparation.state, 'saved');
    assert.equal(saved.preparation.providerSaved, true);
    assert.equal(saved.preparation.ownerSave.proposalRetained, true);
    assert.equal(
      saved.preparation.ownerSave.exports[0].hash,
      saved.preparation.hash
    );
    assert.deepEqual(await f.service['cv-prepare-status'](f.input), saved);
    assert.deepEqual(await f.service['cv-prepare'](f.input), saved);
    assert.equal(f.calls.attached, 1);
    assert.equal(f.calls.detached, 1);
    assert.throws(
      () =>
        cvPrepareResult({
          ...saved.preparation,
          ownerSave: {
            ...saved.preparation.ownerSave,
            exports: [{ hash: 'another-cv', sha256: 'a'.repeat(64) }],
          },
        }),
      { code: 'jobs-cv-state' }
    );
  }
);

test(
  'an observer cleanup failure retains the exact verified native Save',
  { timeout: 5000 },
  async (t) => {
    const page = Object.assign(new EventEmitter(), {
      isClosed: () => false,
      evaluate: async (script) => (typeof script === 'string' ? 'open' : null),
    });
    let ownerSave;
    let cleanups = 0;
    const sha256 = 'a'.repeat(64);
    const f = await setup(t, (input) =>
      observeCvPreparationSave({
        ...input,
        session: { ...input.session, page },
        durationMs: 2000,
        verify: async ({ attempt }) => ({
          exports: [{ hash: attempt.hash, sha256 }],
        }),
        monitor: async ({ receive }) => {
          const { raw } = input.prepared;
          await receive(
            { event: 'about-opened', formId: 'owner', form: raw },
            raw.url
          );
          ownerSave = () =>
            receive(
              {
                event: 'save',
                formId: 'owner',
                form: { ...raw, about: 'Owner revised the biography.' },
              },
              raw.url
            );
          return {
            stop: async () => {
              cleanups++;
              throw new Error('Observer cleanup refused');
            },
          };
        },
      })
    );
    f.prepare(({ change, withPrepared }) => {
      const url = `https://hh.ru/resume/${change.hash}`;
      page.url = () => url;
      const raw = {
        kind: 'about',
        hash: change.hash,
        about: change.after,
        url,
      };
      return withPrepared({
        raw,
        after: raw,
        anchor: { evaluate: async () => {} },
      });
    });
    await f.service['cv-prepare'](f.input);
    ownerSave();
    const { preparation } = await f.service['cv-prepare-drain'](f.input);
    const {
      snapshots: [snapshot],
    } = await f.store.get('jobs-cv-snapshots:jobs');
    assert.equal(snapshot.evidence, 'verified-owner-save-native-export');
    assert.equal(preparation.state, 'saved');
    assert.equal(preparation.providerSaved, true);
    assert.equal(preparation.code, 'jobs-cv-editor-release');
    assert.deepEqual(preparation.ownerSave, {
      savedAt: snapshot.savedAt,
      proposalRetained: false,
      exports: [{ hash: snapshot.hash, sha256 }],
    });
    assert.deepEqual(await f.service['cv-prepare'](f.input), { preparation });
    assert.equal(cleanups, 1);
    assert.equal(f.calls.detached, 1);
    assert.equal(page.listenerCount('close'), 0);
  }
);

const stopOnly = async ({ signal, update }) => {
  await update({ state: 'awaiting-save' });
  if (!signal.aborted) {
    await new Promise((resolve) =>
      signal.addEventListener('abort', resolve, { once: true })
    );
  }
  return { state: 'observation-stopped' };
};

test(
  'a managed bilingual workplace preserves the reviewed exact record',
  { timeout: 5000 },
  async (t) => {
    const changeId = 'en:jobs.0.description';
    const f = await cvPrepareFixture({
      selected: [changeId],
      observeSave: stopOnly,
      openEditor: ({ run }) => run({}),
    });
    t.after(() => f.close());
    const selected = f.review.report.changes.find(({ id }) => id === changeId);
    const input = {
      ...f.input,
      changeId,
      recordId: '2743',
      observeSave: true,
      openEditor: true,
    };
    f.prepare(async ({ change, withPrepared }) => {
      assert.equal(change.hash, selected.hash);
      assert.equal(change.before, selected.before);
      assert.equal(change.workplace.recordId, input.recordId);
      return withPrepared({ raw: { kind: 'workplace' } });
    });
    for (const patch of [
      { observeSave: false },
      { targetId: 'differentTab' },
      { editorBrowserSlot: 'other' },
      { editorBrowserSlot: 'cv-aliases', openEditor: undefined },
    ]) {
      await assert.rejects(f.service['cv-prepare']({ ...input, ...patch }), {
        code: 'jobs-cv-options',
      });
    }
    const armed = await f.service['cv-prepare'](input);
    assert.equal(armed.preparation.state, 'awaiting-save');
    assert.equal(armed.preparation.recordId, input.recordId);
    assert.equal(armed.preparation.editorBrowserSlot, 'cv-aliases');
    const result = await f.service['cv-prepare-cancel'](input);
    assert.equal(result.preparation.state, 'observation-stopped');
    assert.equal(f.calls.attached, 0);
  }
);

for (const type of [LINO_TEXT, LINO_BINARY]) {
  test(
    `a verified Save remains recoverable after editor disconnect fails in ${type}`,
    { timeout: 5000 },
    async (t) => {
      const ownerSave = Promise.withResolvers();
      let editorRuns = 0;
      const f = await cvPrepareFixture({
        openEditor: async ({ run }) => {
          editorRuns++;
          await run({});
          throw new Error('Editor disconnect failed');
        },
        observeSave: async ({ change, update }) => {
          await update({ state: 'awaiting-save' });
          await ownerSave.promise;
          return {
            state: 'saved',
            ownerSave: {
              savedAt: '2026-12-03T12:00:00Z',
              proposalRetained: false,
              exports: [{ hash: change.hash, sha256: 'a'.repeat(64) }],
            },
          };
        },
      });
      t.after(() => ownerSave.resolve());
      t.after(f.close);
      f.prepare(({ withPrepared }) => withPrepared({ raw: { kind: 'about' } }));
      const input = { ...f.input, observeSave: true, openEditor: true };
      const armed = await f.service['cv-prepare'](input);
      assert.equal(armed.preparation.state, 'awaiting-save');
      ownerSave.resolve();
      const confirmed = await f.service['cv-prepare-drain'](input);
      assert.equal(confirmed.preparation.providerSaved, true);
      assert.equal(confirmed.preparation.state, 'saved');
      assert.equal(confirmed.preparation.code, 'jobs-cv-editor-release');
      assert.deepEqual(confirmed.preparation.ownerSave.exports, [
        { hash: confirmed.preparation.hash, sha256: 'a'.repeat(64) },
      ]);
      assert.equal(confirmed.preparation.ownerSave.proposalRetained, false);
      await withRoutes(async (base) => {
        const replay = await wirePost(base, 'cv-prepare', input, type);
        assert.equal(replay.status, 200);
        assert.deepEqual(replay.value, confirmed);
        assert.equal(editorRuns, 1);
      }, f.routeOptions);
    }
  );

  test(
    `a reviewed bilingual draft can open the dedicated editor in ${type}`,
    { timeout: 5000 },
    async (t) => {
      const opens = [];
      const f = await cvPrepareFixture({
        openEditor: async ({ sourceSlot, hash, language, signal, phase }) => {
          opens.push({ sourceSlot, hash, language });
          await phase('waiting-login');
          await new Promise((resolve) =>
            signal.addEventListener('abort', resolve, { once: true })
          );
          signal.throwIfAborted();
        },
      });
      t.after(() => f.close());
      await withRoutes(async (base) => {
        const input = { ...f.input, observeSave: true, openEditor: true };
        const armed = await wirePost(base, 'cv-prepare', input, type);
        assert.equal(armed.status, 200);
        assert.equal(armed.value.preparation.state, 'waiting-login');
        assert.equal(armed.value.preparation.editorBrowserSlot, 'cv-aliases');
        assert.deepEqual(opens, [
          {
            sourceSlot: 'jobs',
            hash: f.review.sources.find(({ cv }) => cv.language === 'en')
              .identity.hash,
            language: 'en',
          },
        ]);
        assert.deepEqual(
          await wirePost(base, 'cv-prepare', input, type),
          armed
        );
        const cancelled = await wirePost(
          base,
          'cv-prepare-cancel',
          input,
          type
        );
        assert.equal(cancelled.value.preparation.state, 'observation-stopped');
        assert.equal(cancelled.value.preparation.providerSaved, false);
        assert.equal(f.calls.attached, 0);
      }, f.routeOptions);
    }
  );

  test(
    `HTTP observation status and cancellation retain the exact selection in ${type}`,
    { timeout: 5000 },
    async (t) => {
      const f = await setup(t, stopOnly);
      await withRoutes(async (base) => {
        const armed = await wirePost(base, 'cv-prepare', f.input, type);
        assert.equal(armed.status, 200);
        assert.equal(armed.value.preparation.state, 'awaiting-save');
        assert.equal(armed.value.preparation.providerSaved, false);
        const response = await fetch(
          `${base}/api/vacancies/cv-prepare-status?browserSlot=jobs&requestId=${f.input.requestId}`,
          { headers: { accept: type } }
        );
        assert.equal(response.status, 200);
        assert.deepEqual(
          decodeWire(
            await response.arrayBuffer(),
            response.headers.get('content-type')
          ),
          armed.value
        );
        assert.equal(
          (await fetch(`${base}/api/vacancies/cv-prepare-drain`)).status,
          404
        );
        const cancelled = await wirePost(
          base,
          'cv-prepare-cancel',
          f.input,
          type
        );
        assert.equal(cancelled.status, 200);
        assert.equal(cancelled.value.preparation.state, 'observation-stopped');
        assert.equal(cancelled.value.preparation.providerSaved, false);
        assert.equal(f.calls.detached, 1);
      }, f.routeOptions);
    }
  );
}

test(
  'foreground CLI observes an existing draft and exits after verified owner Save',
  { timeout: 5000 },
  async (t) => {
    const clicked = Promise.withResolvers();
    const f = await setup(t, async ({ change, update, signal }) => {
      await update({ state: 'awaiting-save' });
      if (!signal.aborted) {
        await Promise.race([
          clicked.promise,
          new Promise((resolve) =>
            signal.addEventListener('abort', resolve, { once: true })
          ),
        ]);
      }
      signal.throwIfAborted();
      await update({ state: 'verifying' });
      return {
        state: 'saved',
        ownerSave: {
          savedAt: '2026-12-03T12:00:00Z',
          proposalRetained: false,
          exports: [{ hash: change.hash, sha256: 'b'.repeat(64) }],
        },
      };
    });
    const output = [];
    const commands = createVacancyCommands({
      openStore: async () => f.store,
      ...f.routeOptions.service,
    });
    assert.equal(
      await commands['vacancies-cv-prepare'](
        {
          fingerprint: f.input.fingerprint,
          'change-id': f.input.changeId,
          'request-id': f.input.requestId,
          'observe-save': 'true',
          'observe-existing': 'true',
        },
        (value) => {
          const { preparation } = decodeWire(value);
          output.push(preparation);
          if (preparation.state === 'awaiting-save') {
            clicked.resolve();
          }
        }
      ),
      0
    );
    assert.deepEqual(
      output.map(({ state }) => state),
      ['awaiting-save', 'saved']
    );
    assert.equal(output[1].ownerSave.proposalRetained, false);
    assert.equal(output[0].observeExisting, true);
    assert.equal(f.calls.detached, 1);
  }
);

test(
  'stopping an owner Save observation drains the browser and leaves the provider draft unconfirmed',
  { timeout: 5000 },
  async (t) => {
    const f = await setup(t, async ({ signal, update }) => {
      await update({ state: 'awaiting-save' });
      await new Promise((resolve) =>
        signal.addEventListener('abort', resolve, { once: true })
      );
      return { state: 'observation-stopped' };
    });
    const result = await f.service['cv-prepare'](f.input);
    assert.equal(result.preparation.state, 'awaiting-save');
    const stopped = await f.service['cv-prepare-cancel'](f.input);
    assert.equal(stopped.preparation.state, 'observation-stopped');
    assert.equal(stopped.preparation.providerSaved, false);
    assert.equal(f.calls.detached, 1);
    assert.deepEqual(await f.service['cv-prepare'](f.input), stopped);
  }
);

test(
  'a verification refusal never produces an owner Save receipt',
  { timeout: 5000 },
  async (t) => {
    const f = await setup(t, async ({ update }) => {
      await update({ state: 'awaiting-save' });
      await update({ state: 'verifying' });
      throw Object.assign(new Error('Fresh export did not match'), {
        code: 'jobs-cv-mismatch',
      });
    });
    await f.service['cv-prepare'](f.input);
    const closed = await f.service['cv-prepare-drain'](f.input);
    assert.equal(closed.preparation.state, 'save-unconfirmed');
    assert.equal(closed.preparation.providerSaved, false);
    assert.equal(closed.preparation.ownerSave, undefined);
    assert.equal(closed.preparation.code, 'jobs-cv-mismatch');
  }
);
