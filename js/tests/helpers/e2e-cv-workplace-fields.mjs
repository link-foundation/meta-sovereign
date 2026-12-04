import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { cvWorkplacePrepareBrowserFixture } from '../../../experiments/issue-56/cv-workplace-prepare-browser-fixture.mjs';
import { cvWorkplaceFieldsPatch } from '../../../experiments/issue-56/cv-workplace-fields-fixture.mjs';
import { readCvEditorDocument } from '../../src/jobs/cv-watch-document.js';
import { cvSaveAttempt } from '../../src/jobs/cv-watch-verification.js';
import { clickCvPreparation } from './e2e-cv-prepare-recovery.mjs';
import { traceBrowserScenario } from './e2e-browser-scenarios.mjs';
import { installCvWorkplaceTrace } from './e2e-cv-workplace-trace.mjs';

const screenshot = async (target, directory, name, fullPage = false) => {
  if (directory) {
    await mkdir(directory, { recursive: true });
    await target.screenshot({ path: join(directory, `${name}.png`), fullPage });
  }
};

const configureReview = async (f, panel, trace = () => {}, language = 'en') => {
  const { identity } = f.data.sources.find(
    (row) => row.identity.language === language
  );
  await panel
    .locator('[data-cv-workplace-export]')
    .selectOption(`${identity.exportId}:${identity.hash}`);
  await trace('export-selected');
  await panel.locator('[data-cv-workplace-action="loadSource"]').click();
  await trace('load-clicked');
  await panel.locator('[data-cv-workplace-fields]').waitFor();
  await trace('fields-loaded');
  await panel
    .locator('[data-cv-workplace-record]')
    .fill(language === 'en' ? '123' : '456');
  for (const key of [
    'company',
    'position',
    'description',
    'website',
    'start',
  ]) {
    await panel
      .locator(`[data-cv-workplace-field="${key}"]`)
      .fill(
        language === 'ru' && key === 'position'
          ? 'Ведущий инженер'
          : cvWorkplaceFieldsPatch[key]
      );
  }
  await panel.locator('[data-cv-workplace-field="current"]').uncheck();
  await panel
    .locator('[data-cv-workplace-field="end"]')
    .fill(cvWorkplaceFieldsPatch.end);
  await panel.locator('[data-cv-workplace-field="areaId"]').selectOption('2');
  await panel.locator('[data-cv-workplace-industry="7.540"]').uncheck();
  await panel.locator('[data-cv-workplace-industry="7.541"]').check();
  await panel.locator('[data-cv-workplace-action="propose"]').click();
  await panel.locator('[data-cv-workplace-plan="draft"]').waitFor();
  assert.equal(
    await panel.locator('[data-cv-workplace-action="prepare"]').count(),
    0
  );
  await panel.locator('[data-cv-workplace-action="approve"]').click();
  await panel.locator('[data-cv-workplace-plan="reviewed"]').waitFor();
};

export const verifyCvWorkplacePairOrder = async (
  browser,
  { before = false, screenshots } = {}
) => {
  const f = await cvWorkplacePrepareBrowserFixture(browser, {
    fieldsMode: true,
    followupMode: true,
    singleTarget: true,
    pairedWorkplace: true,
    dedicatedEditor: true,
  });
  const { page, provider, counters, store } = f;
  try {
    await page.setViewportSize({ width: 390, height: 1100 });
    await page.goto(`${f.base}/#/cv`);
    const panel = page.locator('[data-cv-workplace-review]');
    const action = (name) =>
      panel.locator(`[data-cv-workplace-action="${name}"]`);
    const selection = panel.locator('[data-cv-workplace-pair-selected]');
    const rows = panel.locator('[data-cv-workplace-queue-item]');
    const english = rows.first();
    const russian = rows.nth(1);
    await configureReview(f, panel, undefined, 'ru');
    if (before) {
      await action('queueAdd').scrollIntoViewIfNeeded();
      await screenshot(page, screenshots, 'pair-before');
      assert.equal(await action('queuePairSelect').count(), 1);
    }
    await action('queuePairSelect').click();
    await selection.waitFor();
    assert.match(await selection.innerText(), /· RU ·/u);
    await configureReview(f, panel);
    await action('queuePairAdd').click();
    await russian.waitFor();
    await selection.waitFor({ state: 'detached' });
    assert.match(await english.innerText(), /· EN · 123/u);
    assert.match(await russian.innerText(), /· RU · 456/u);
    const prepare = '[data-cv-workplace-action="queuePrepare"]';
    const save = '[data-qa="profile-layout-save-button"]';
    assert.equal(await russian.locator(prepare).count(), 0);
    assert.equal(counters.saves, 0);
    await russian.scrollIntoViewIfNeeded();
    await screenshot(page, screenshots, 'pair-queued');
    const dedicated = panel.locator('[data-cv-workplace-queue-editor]');
    assert.equal(await dedicated.count(), 1);
    await dedicated.check();
    await screenshot(page, screenshots, 'pair-dedicated-editor');
    await english.locator(prepare).click();
    await panel
      .locator('[data-cv-preparation-state="awaiting-save"]')
      .waitFor();
    assert.equal(counters.dedicatedOpened, 1);
    assert.equal(counters.saves, 0);
    assert.equal(await russian.locator(prepare).count(), 0);
    await provider.locator(save).click();
    await page
      .locator(
        '[data-cv-workplace-queue-item][data-cv-workplace-queue-state="saved"]'
      )
      .waitFor();
    await page.reload();
    await russian.locator(prepare).waitFor();
    assert.match(await english.innerText(), /· EN · 123/u);
    assert.equal(counters.saves, 1);
    assert.equal(counters.attached, 1);
    await russian.scrollIntoViewIfNeeded();
    await screenshot(page, screenshots, 'pair-russian-ready');
    const admission = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname ===
          '/api/vacancies/cv-workplace-queue-prepare'
    );
    await russian.locator(prepare).click();
    const response = await admission;
    assert.equal(response.status(), 200);
    const receipt = panel.locator(
      '[data-cv-preparation-state="awaiting-save"], [data-cv-preparation-state="uncertain"], [data-cv-preparation-state="blocked"]'
    );
    await receipt.waitFor();
    const state = await receipt.getAttribute('data-cv-preparation-state');
    if (state !== 'awaiting-save') {
      const expected = f.data.sources.find(
        (row) => row.identity.language === 'ru'
      ).cv.jobs[0];
      console.error('[paired-workplace]', {
        nativePath: new URL(provider.url()).pathname,
        charset: await provider.evaluate(
          () => globalThis.document.characterSet
        ),
        hydrated: await provider.evaluate(() => globalThis.fixtureHydrated),
        exactCompany: await provider
          .getByRole('heading', { name: expected.company, exact: true })
          .count(),
      });
    }
    assert.equal(state, 'awaiting-save');
    const nativeUrl = new URL(provider.url());
    const russianHash = f.data.sources.find(
      (row) => row.identity.language === 'ru'
    ).identity.hash;
    assert.equal(nativeUrl.pathname, '/profile/edit/experience/456');
    assert.equal(nativeUrl.searchParams.get('resumeFrom'), russianHash);
    await provider.locator(save).click();
    await russian
      .and(page.locator('[data-cv-workplace-queue-state="saved"]'))
      .waitFor();
    await page.reload();
    await russian
      .and(page.locator('[data-cv-workplace-queue-state="saved"]'))
      .waitFor();
    assert.equal(counters.saves, 2);
    assert.equal(counters.dedicatedOpened, 1);
    assert.equal(counters.attached, 2);
    const { snapshots } = await store.get('jobs-cv-snapshots:jobs');
    assert.equal(snapshots.length, 2);
    const saved = snapshots.find(({ hash }) => hash === russianHash);
    assert.equal(saved.workplace.recordId, '456');
    assert.equal(saved.cv.jobs[0].position, 'Ведущий инженер');
    assert.deepEqual(f.errors, []);
    await russian.scrollIntoViewIfNeeded();
    await screenshot(page, screenshots, 'pair-saved');
  } finally {
    await f.close();
  }
};

export const verifyCvWorkplaceAutomaticQueue = async (
  browser,
  { screenshots, beforeBundle } = {}
) => {
  const f = await cvWorkplacePrepareBrowserFixture(browser, {
    fieldsMode: true,
    followupMode: true,
    singleTarget: true,
    dedicatedEditor: true,
    automaticQueue: true,
  });
  const { page, provider, counters } = f;
  try {
    if (beforeBundle) {
      await page.route('**/app.min.js', (route) =>
        route.fulfill({
          path: beforeBundle,
          contentType: 'application/javascript',
        })
      );
    }
    await page.setViewportSize({ width: 390, height: 1100 });
    await page.goto(`${f.base}/#/cv`);
    const panel = page.locator('[data-cv-workplace-review]');
    await configureReview(f, panel);
    await panel.locator('[data-cv-workplace-action="queueAdd"]').click();
    const queued = panel.locator('[data-cv-workplace-queue-item]');
    const awaiting = panel.locator(
      '[data-cv-preparation-state="awaiting-save"]'
    );
    const editor = provider.locator('[data-qa="profile-layout-save-button"]');
    await editor.waitFor();
    if (screenshots) {
      await queued.scrollIntoViewIfNeeded();
      await screenshot(page, screenshots, 'automatic-queue-native-open');
    }
    await awaiting.waitFor();
    assert.equal(
      await panel.locator('[data-cv-preparation-recovery]').count(),
      0
    );
    assert.equal(counters.dedicatedOpened, 1);
    assert.equal(counters.saves, 0);
    await awaiting.scrollIntoViewIfNeeded();
    await screenshot(page, screenshots, 'automatic-queue-awaiting-save');
    await editor.click();
    await queued
      .and(panel.locator('[data-cv-workplace-queue-state="saved"]'))
      .waitFor();
    assert.equal(counters.saves, 1);
    assert.deepEqual(f.errors, []);
  } finally {
    await f.close();
  }
};

export const verifyCvWorkplaceFieldsSave = async (
  browser,
  {
    before = false,
    screenshots,
    queueActionsScreenshot,
    queue = false,
    ordered = false,
    priority = false,
    withdrawOnly = false,
  } = {}
) => {
  const revisions = withdrawOnly
    ? [true]
    : before || priority
      ? [false]
      : [false, true];
  for (const revised of revisions) {
    const f = await cvWorkplacePrepareBrowserFixture(browser, {
      fieldsMode: true,
      followupMode: true,
      singleTarget: true,
    });
    const { page, provider, counters, store } = f;
    try {
      await page.setViewportSize({ width: 390, height: 1100 });
      await page.goto(`${f.base}/#/cv`);
      const panel = page.locator('[data-cv-workplace-review]');
      await configureReview(f, panel);
      const receipt = panel.locator('[data-cv-preparation-state]');
      const verify = panel.locator(
        '[data-cv-workplace-action="prepareAndVerify"]'
      );
      const add = panel.locator('[data-cv-workplace-action="queueAdd"]');
      const entries = panel.locator('[data-cv-workplace-queue-item]');
      const queued = entries.first();
      const successor = entries.nth(1);
      const successorPrepare = successor.locator(
        '[data-cv-workplace-action="queuePrepare"]'
      );
      const maintenance = page.locator(
        '[data-cv-prepare-change="en:jobs.0.description"]'
      );
      const queueHold = page.locator('[data-cv-prepare-queue-held]');
      const shot = async (name, focus) => {
        await focus.scrollIntoViewIfNeeded();
        await screenshot(page, screenshots, name);
      };
      if (priority) {
        await page
          .locator('[data-cv-prepare-record="en:jobs.0.description"]')
          .fill('123');
        assert.equal(await maintenance.isEnabled(), true);
      }
      if (before && !ordered && !priority) {
        await shot(
          queue ? 'queue-before' : 'review-before',
          panel.locator('[data-cv-workplace-action="prepare"]')
        );
      }
      assert.equal(await verify.count(), 1);
      if (queue) {
        assert.equal(
          await add.count(),
          1,
          'A reviewed edit can enter the queue'
        );
        await add.click();
        await queued.waitFor();
        if (queueActionsScreenshot && !revised) {
          await verify.scrollIntoViewIfNeeded();
          await page.screenshot({ path: queueActionsScreenshot });
        }
        assert.equal(await verify.isDisabled(), true);
        if (priority && before) {
          await shot('maintenance-before', maintenance);
          assert.equal(await queueHold.count(), 1);
        }
        if (priority || ordered) {
          await queueHold.waitFor();
          assert.equal(await maintenance.isDisabled(), true);
        }
        if (priority) {
          await shot('maintenance-paused', queueHold);
        }
        if (ordered) {
          await panel
            .locator('[data-cv-workplace-field="position"]')
            .fill('Later reviewed role');
          await panel.locator('[data-cv-workplace-action="propose"]').click();
          await panel.locator('[data-cv-workplace-plan="draft"]').waitFor();
          await panel.locator('[data-cv-workplace-action="approve"]').click();
          await panel.locator('[data-cv-workplace-plan="reviewed"]').waitFor();
          await add.click();
          await successor.waitFor();
          if (before && !withdrawOnly) {
            await shot('queue-order-before', entries.last());
          }
          assert.equal(await successorPrepare.count(), 0);
        }
        assert.equal(
          await queued.getAttribute('data-cv-workplace-queue-state'),
          'pending'
        );
        assert.equal(counters.saves, 0);
        await page.reload();
        await queued.waitFor();
        if (!revised && !ordered && !priority) {
          await shot('queue-recovered', queued);
        }
      }
      await clickCvPreparation(
        page,
        queue
          ? queued.locator('[data-cv-workplace-action="queuePrepare"]')
          : verify,
        'awaiting-save'
      );
      assert.equal(counters.saves, 0);
      assert.equal(await store.get('jobs-cv-snapshots:jobs'), null);
      if (!revised && !ordered && !priority) {
        await shot('awaiting-owner-save', receipt);
      }
      const position = revised
        ? 'Owner revised the role'
        : cvWorkplaceFieldsPatch.position;
      if (revised) {
        await provider.locator('input[name="position"]').fill(position);
      }
      await provider.locator('[data-qa="profile-layout-save-button"]').click();
      await panel.locator('[data-cv-preparation-state="saved"]').waitFor();
      const requestId = await receipt.getAttribute(
        'data-cv-preparation-request'
      );
      const saved = await store.get(`jobs-cv-prepare:${requestId}`);
      assert.equal(saved.ownerSave.proposalRetained, !revised);
      assert.equal(saved.recordId, '123');
      assert.equal(saved.ownerSave.exports.length, 2);
      const { snapshots } = await store.get('jobs-cv-snapshots:jobs');
      const job = snapshots.find(({ hash }) => hash === saved.hash).cv.jobs[0];
      assert.equal(job.company, cvWorkplaceFieldsPatch.company);
      assert.equal(job.position, position);
      assert.deepEqual(
        job.industries.map(({ id }) => id),
        cvWorkplaceFieldsPatch.industryIds
      );
      assert.equal(counters.saves, 1);
      if (queue) {
        await queued
          .and(
            panel.locator(
              `[data-cv-workplace-queue-state="${revised ? 'pending' : 'saved'}"][data-cv-workplace-queue-attempt="saved"]`
            )
          )
          .waitFor();
        if (ordered) {
          await successor.waitFor();
          await successorPrepare.waitFor({
            state: revised ? 'detached' : 'visible',
          });
          assert.equal(
            await successor.getAttribute('data-cv-workplace-queue-state'),
            'pending'
          );
        }
      }
      await page.reload();
      await panel.locator('[data-cv-preparation-state="saved"]').waitFor();
      assert.equal(
        await receipt.getAttribute('data-cv-preparation-request'),
        requestId
      );
      assert.equal(counters.saves, 1);
      if (ordered && revised) {
        await verifyWorkplaceWithdrawal({
          page,
          queued,
          successorPrepare,
          counters,
          screenshots,
          before,
        });
      }
      if (priority) {
        await queueHold.waitFor({ state: 'detached' });
        await shot('maintenance-released', queued);
      }
      if (!priority && !withdrawOnly) {
        await shot(
          queue
            ? ordered
              ? revised
                ? 'queue-order-held'
                : 'queue-order-advanced'
              : revised
                ? 'queue-pending-after-owner-revision'
                : 'queue-confirmed'
            : revised
              ? 'confirmed-owner-revision'
              : 'confirmed-reviewed-draft',
          ordered ? successor : queue ? queued : receipt
        );
      }
      assert.deepEqual(f.errors, []);
    } finally {
      await f.close();
    }
  }
};

const verifyWorkplaceWithdrawal = async ({
  page,
  queued,
  successorPrepare,
  counters,
  screenshots,
  before,
}) => {
  const withdraw = queued.locator('[data-cv-workplace-action="queueWithdraw"]');
  if (before) {
    await queued.scrollIntoViewIfNeeded();
    await screenshot(page, screenshots, 'before');
  }
  await withdraw.click(before ? { timeout: 2000 } : {});
  const withdrawn = queued.and(
    page.locator('[data-cv-workplace-queue-state="withdrawn"]')
  );
  await withdrawn.waitFor();
  await successorPrepare.waitFor();
  if (screenshots) {
    await withdrawn.scrollIntoViewIfNeeded();
    await screenshot(page, screenshots, 'after');
  }
  await page.reload();
  await withdrawn.waitFor();
  await successorPrepare.waitFor();
  assert.equal(
    await withdrawn.getAttribute('data-cv-workplace-queue-attempt'),
    'saved'
  );
  assert.equal(counters.saves, 1, 'withdrawal never clicks the native editor');
};
export const verifyCvWorkplaceQueueOpenDraft = async (
  browser,
  { before = false, screenshots } = {}
) => {
  const f = await cvWorkplacePrepareBrowserFixture(browser, {
    fieldsMode: true,
    followupMode: true,
    singleTarget: true,
  });
  const { page, provider, counters } = f;
  const shot = async (name, focus) => {
    if (screenshots) {
      await focus.scrollIntoViewIfNeeded();
      await screenshot(page, screenshots, name);
    }
  };
  try {
    await page.setViewportSize({ width: 390, height: 1100 });
    await page.goto(`${f.base}/#/cv`);
    const panel = page.locator('[data-cv-workplace-review]');
    await configureReview(f, panel);
    await panel.locator('[data-cv-workplace-action="queueAdd"]').click();
    const queued = panel.locator('[data-cv-workplace-queue-item]');
    await queued.waitFor();
    const observe = queued.locator('[data-cv-workplace-action="queueObserve"]');
    if (before) {
      await shot('open-draft-before', queued);
      assert.equal(
        await observe.count(),
        1,
        'The queue can observe an open draft'
      );
      return;
    }
    await clickCvPreparation(
      page,
      panel.locator('[data-cv-workplace-action="prepare"]'),
      'prepared'
    );
    const navigations = counters.navigations;
    const role = provider.locator('input[name="position"]');
    await role.fill('Separate owner draft');
    await clickCvPreparation(page, observe, 'failed');
    assert.equal(await role.inputValue(), 'Separate owner draft');
    assert.equal(counters.navigations, navigations);
    assert.equal(counters.saves, 0);
    await role.fill(cvWorkplaceFieldsPatch.position);
    const read = () => provider.evaluate(readCvEditorDocument);
    const draft = await read();
    await clickCvPreparation(page, observe, 'awaiting-save');
    assert.deepEqual(await read(), draft);
    assert.equal(counters.navigations, navigations);
    assert.equal(counters.saves, 0);
    const armed = panel.locator('[data-cv-preparation-state="awaiting-save"]');
    await shot('open-draft-observed', armed);
    await provider.locator('[data-qa="profile-layout-save-button"]').click();
    await queued
      .and(panel.locator('[data-cv-workplace-queue-state="saved"]'))
      .waitFor();
    await page.reload();
    await queued
      .and(panel.locator('[data-cv-workplace-queue-state="saved"]'))
      .waitFor();
    assert.equal(counters.saves, 1);
    assert.deepEqual(f.errors, []);
    await shot('open-draft-confirmed', queued);
  } finally {
    await f.close();
  }
};
const verifyOwnerConflicts = async (f, prepare, page) => {
  const { provider } = f;

  await f.open();
  await provider.waitForFunction(() => globalThis.fixtureHydrated);
  f.beforeRead(() =>
    provider.locator('input[name="position"]').fill('Owner during fresh read')
  );
  await clickCvPreparation(page, prepare, 'failed');
  assert.equal(
    await provider.locator('input[name="position"]').inputValue(),
    'Owner during fresh read'
  );
  assert.equal(await provider.evaluate(() => globalThis.fixtureInputs), 0);
  await f.open();
  await provider.waitForFunction(() => globalThis.fixtureHydrated);
  await provider.evaluate(() => {
    globalThis.fixtureConcurrentOwner = true;
  });
  await clickCvPreparation(page, prepare, 'uncertain');
  assert.equal(
    await provider.locator('input[name="position"]').inputValue(),
    'Owner concurrent position'
  );
  assert.equal(
    await provider.locator('textarea').inputValue(),
    f.change.before
  );
  assert.equal(f.counters.saves, 0);
};
export const verifyCvWorkplaceFields = async (
  browser,
  { before = false, screenshots } = {}
) => {
  const f = await cvWorkplacePrepareBrowserFixture(browser, {
    fieldsMode: true,
  });
  const { page, provider } = f;
  const trace = await installCvWorkplaceTrace(page);
  const panel = page.locator('[data-cv-workplace-review]');
  const prepare = panel.locator('[data-cv-workplace-action="prepare"]');
  const read = async () =>
    cvSaveAttempt(await provider.evaluate(readCvEditorDocument));
  const shot = (name, target = page) =>
    screenshot(target, screenshots, name, target === provider);
  let cases = 0;
  const run = async (name, work) => {
    await traceBrowserScenario('cv-workplace-fields', name, work);
    cases++;
  };
  try {
    await page.goto(`${f.base}/#/cv`);
    await page.locator('[data-cv-technology-review]').waitFor();
    if (before) {
      await page
        .locator('[data-cv-technology-review]')
        .scrollIntoViewIfNeeded();
      await shot('cv-workplace-fields-before');
      assert.equal(
        await panel.count(),
        1,
        'All workplace fields need an explicit review and native draft preparation flow'
      );
      return;
    }
    await panel.waitFor();
    await run(
      'review and approve all nine fields before exact native draft preparation',
      async () => {
        await configureReview(f, panel, trace);
        await f.open({ delay: 300, context: true });
        const baseline = await read();
        const navigations = f.counters.navigations;
        await clickCvPreparation(page, prepare, 'prepared');
        assert.deepEqual(await read(), {
          ...baseline,
          ...Object.fromEntries(
            [
              'company',
              'position',
              'description',
              'website',
              'start',
              'end',
              'current',
            ].map((key) => [key, cvWorkplaceFieldsPatch[key]])
          ),
          area: 'Moscow',
          industryText: 'Automation',
        });
        assert.equal(f.counters.navigations, navigations);
        assert.equal(
          await provider.evaluate(() => globalThis.fixturePickerSaves),
          1
        );
        assert.equal(await provider.evaluate(() => globalThis.fixtureSaves), 0);
        assert.equal(
          await provider.evaluate(() => globalThis.fixtureCancels),
          0
        );
        await shot('cv-workplace-fields-native', provider);
        await panel
          .locator('[data-cv-workplace-plan]')
          .scrollIntoViewIfNeeded();
        await shot('cv-workplace-fields-desktop');
      }
    );
    await run(
      'owner changes made during fresh read and native typing survive without restoration',
      () => verifyOwnerConflicts(f, prepare, page)
    );
    await run(
      'shared, wrong-record and stale-native forms refuse preparation without typing',
      async () => {
        for (const options of [
          { shared: true },
          { recordId: '456' },
          { saved: { company: 'Other saved employer' } },
        ]) {
          await f.open(options);
          await provider.waitForFunction(() => globalThis.fixtureHydrated);
          const baseline = await read();
          await clickCvPreparation(page, prepare, 'failed');
          assert.deepEqual(await read(), baseline);
          assert.equal(
            await provider.evaluate(() => globalThis.fixtureInputs),
            0
          );
        }
      }
    );
    await run(
      'lost reply recovers the same approved plan and preparation on a phone without another edit',
      async () => {
        await f.open();
        await page.route('**/api/vacancies/cv-prepare', async (route) => {
          await route.fetch();
          await route.abort('connectionreset');
        });
        await prepare.click();
        await page.locator('[data-vacancy-error]').waitFor();
        await page.unroute('**/api/vacancies/cv-prepare');
        const attachments = f.counters.attached;
        const native = await read();
        await page.setViewportSize({ width: 390, height: 844 });
        await page.reload();
        await panel.locator('[data-cv-workplace-plan="reviewed"]').waitFor();
        await panel.locator('[data-cv-preparation-state="prepared"]').waitFor();
        await panel.locator('[data-cv-workplace-action="status"]').click();
        await panel.locator('[data-cv-preparation-state="prepared"]').waitFor();
        assert.equal(f.counters.attached, attachments);
        assert.deepEqual(await read(), native);
        assert.equal(f.counters.saves, 0);
        const geometry = await panel.evaluate((node) => ({
          width: node.clientWidth,
          scroll: node.scrollWidth,
        }));
        assert.ok(geometry.scroll <= geometry.width + 1);
        await panel
          .locator('[data-cv-preparation-state]')
          .scrollIntoViewIfNeeded();
        await shot('cv-workplace-fields-phone');
      }
    );
    assert.equal(f.counters.attached, f.counters.detached);
    assert.deepEqual(f.errors, []);
    console.log(
      '[cv-workplace-fields-evidence]',
      JSON.stringify({ cases, ...f.counters, errors: f.errors })
    );
    return { cases };
  } catch (error) {
    await trace('failed').catch((failure) => {
      console.error('[cv-workplace-debug-failed]', failure.message);
    });
    throw error;
  } finally {
    await f.close();
  }
};
