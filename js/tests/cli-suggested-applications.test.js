import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApplicationCommands } from '../src/cli/application-command.js';
import { applicationBatchCommand } from '../src/cli/application-batch-command.js';
import { validateVacancySearch } from '../src/jobs/search-result.js';
import { decodeWire } from '../src/transport/lino.js';
import { discoveryFixture } from '../../experiments/issue-56/discovery-fixture.mjs';
import { applicationBatchFixture } from '../../experiments/issue-56/application-batch-fixture.mjs';
import { resumeListFixture } from '../../experiments/issue-56/resume-list-fixture.mjs';

// Deno's Windows signal shim registers the Ctrl+C handler and ignores SIGTERM.
const interruptSignal = process.platform === 'win32' ? 'SIGINT' : 'SIGTERM';

const setup = async (t, options) => {
  const directory = await mkdtemp(join(tmpdir(), 'suggested-application-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const letter = join(directory, 'letter.txt');
  await writeFile(letter, 'Cover letter expressly chosen for this run.');
  const batch = applicationBatchFixture(t);
  const resumeReads = [];
  const discovery = discoveryFixture(t, {
    store: batch.serviceOptions.store,
    readResumes: ({ browserSlot }) => {
      resumeReads.push(browserSlot);
      return resumeListFixture(browserSlot);
    },
    ...options,
  });
  let openedStores = 0;
  const commands = createApplicationCommands({
    ...batch.serviceOptions,
    ...discovery.serviceOptions,
    applicationInput() {
      assert.fail('The unattended command must not open stdin.');
    },
    openStore: async () => {
      openedStores++;
      return discovery.store;
    },
  });
  const input = {
    'request-id': 'suggested-run',
    'cover-letter-file': letter,
    'discovery-max-pages': '1',
    'discovery-query': 'Rust developer',
    'discovery-area': '1',
    'discovery-remote': true,
    'max-applications': '1',
    'no-auto-select-resume-language': true,
    'vacancy-preview-seconds': '0',
    'review-delay-ms': '0',
    confirm: 'none',
  };
  const output = [];
  return {
    batch,
    discovery,
    resumeReads,
    output,
    stores: () => openedStores,
    run: (changes) =>
      commands['vacancies-application-batch'](
        { ...input, ...changes },
        (line) => output.push(decodeWire(line))
      ),
  };
};

test(
  'one CLI command defaults to the latest Russian résumé and delivers once',
  { timeout: 5000 },
  async (t) => {
    const f = await setup(t);
    assert.equal(await f.run(), 0);
    assert.deepEqual(f.resumeReads, ['jobs']);
    const [search] = f.discovery.searches;
    const filters = new URL(search.url).searchParams;
    assert.equal(filters.get('resume'), 'russian-new');
    assert.equal(filters.get('text'), 'Rust developer');
    assert.equal(filters.get('area'), '1');
    assert.equal(filters.get('work_format'), 'REMOTE');
    assert.equal(f.discovery.searches.length, 1);
    assert.deepEqual(
      f.output.slice(0, 2).map((message) => message.discovery?.phase),
      ['running', 'completed']
    );
    assert.equal(f.output[2].batch.discoveryRequestId, 'suggested-run');
    const receipt = f.output.at(-1).batch;
    assert.equal(receipt.phase, 'completed');
    assert.equal(receipt.discoveryRequestId, 'suggested-run');
    assert.equal(receipt.delivered, 1);
    assert.equal(f.batch.state.submitted, 1);
    assert.equal(await f.run(), 0);
    assert.deepEqual(f.output.at(-1).batch, receipt);
    assert.equal(f.batch.state.submitted, 1);
    assert.equal(f.resumeReads.length, 1);
    assert.equal(f.discovery.searches.length, 1);
  }
);

test(
  'an explicit any-language preference uses the newest résumé across languages',
  { timeout: 5000 },
  async (t) => {
    const f = await setup(t);
    assert.equal(
      await f.run({ 'discovery-resume-language': 'any', 'test-mode': true }),
      0
    );
    assert.equal(f.output[0].discovery.options.resumeLanguage, 'any');
    assert.equal(f.output[0].discovery.options.search.resume, 'english');
    await assert.rejects(
      f.run({ 'discovery-resume-language': 'ru', 'test-mode': true }),
      { code: 'jobs-discovery-conflict' }
    );
    assert.equal(f.discovery.searches.length, 1);
    assert.equal(f.batch.state.submitted, 0);
  }
);

test(
  'the suggested command validates the letter and bounds before opening the store',
  { timeout: 5000 },
  async (t) => {
    const f = await setup(t);
    await assert.rejects(
      f.run({ 'cover-letter-file': undefined }),
      /choose a cover letter/iu
    );
    await assert.rejects(f.run({ 'discovery-max-pages': '101' }), {
      code: 'jobs-discovery-unconfirmed',
    });
    await assert.rejects(f.run({ 'discovery-resume-language': 'fr' }), {
      code: 'jobs-input',
    });
    assert.equal(f.stores(), 0);
    assert.deepEqual(f.resumeReads, []);
  }
);

test(
  'a signal during discovery cannot start a batch or submit an application',
  { timeout: 5000 },
  async (t) => {
    const search = Promise.withResolvers();
    const f = await setup(t, {
      readSearch: (_url, { signal }) => {
        search.resolve();
        return new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason), {
            once: true,
          });
        });
      },
    });
    const result = f.run();
    await search.promise;
    assert.ok(
      process.emit(interruptSignal),
      `Missing ${interruptSignal} handler`
    );
    assert.equal(await result, 130);
    assert.equal(f.output.at(-1).discovery.phase, 'stopped');
    assert.equal(f.batch.state.submitted, 0);
    const status = await f.batch.service['application-batch-status']({
      requestId: 'suggested-run',
    });
    assert.equal(status.batch, null);
  }
);

test(
  'an empty suggestion list ends with its discovery receipt',
  { timeout: 5000 },
  async (t) => {
    const f = await setup(t, {
      readSearch: (url) =>
        validateVacancySearch({ url, cards: [], empty: true, next: null }, url),
    });
    assert.equal(await f.run(), 0);
    assert.equal(f.output.at(-1).discovery.phase, 'completed');
    assert.deepEqual(f.output.at(-1).discovery.entries, []);
    assert.equal(f.batch.state.opened, 0);
    const status = await f.batch.service['application-batch-status']({
      requestId: 'suggested-run',
    });
    assert.equal(status.batch, null);
  }
);

test(
  'an unattended batch drains after a signal arrives during admission',
  { timeout: 5000 },
  async () => {
    const begun = Promise.withResolvers();
    const admitted = Promise.withResolvers();
    const worker = Promise.withResolvers();
    const effects = [];
    const receipt = { batch: { phase: 'stopped' } };
    const service = {
      async 'application-batch-start'() {
        begun.resolve();
        await admitted.promise;
        effects.push('admitted');
        return { batch: { phase: 'starting' } };
      },
      'application-batch-drain': () => worker.promise,
      'application-batch-stop': () => {
        effects.push('stopped');
        worker.resolve();
        return receipt;
      },
      'application-batch-status': () => receipt,
    };
    const result = applicationBatchCommand(
      service,
      { requestId: 'admission-stop' },
      () => {}
    );
    await begun.promise;
    assert.ok(
      process.emit(interruptSignal),
      `Missing ${interruptSignal} handler`
    );
    admitted.resolve();
    assert.equal(await result, 0);
    assert.deepEqual(effects, ['admitted', 'stopped']);
  }
);
