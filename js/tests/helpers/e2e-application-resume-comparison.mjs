import assert from 'node:assert/strict';
import { applicationResumeComparisonFixture } from '../../../experiments/issue-56/application-resume-comparison-fixture.mjs';
import { routePublishedWebBundle } from '../../../experiments/issue-56/published-web-bundle.mjs';
import { applicationPanelBrowser } from './application-panel-browser.mjs';
import { nativeApplicationForm } from './application-native-request.mjs';
import { waitForCvSaveObservation } from './e2e-cv-prepare-recovery.mjs';

const verifyAliasDraft = async (
  fixture,
  controls,
  aliases,
  owned,
  { shots, separate, workplaceAlias, workplaceAliasBefore }
) => {
  const { page, action } = controls;
  const { native } = fixture;
  const shot = controls.screenshot(shots, 'application-about');
  const draft = aliases.locator('[data-application-alias-review]');
  const command = (name) =>
    draft.locator(`[data-application-alias-action="${name}"]`);
  const receipt = (state) =>
    draft.locator(`[data-cv-preparation-state="${state}"]`);
  const managed = separate === 'managed';
  await command('review').click();
  if (workplaceAliasBefore) {
    await draft
      .getByText('No About text can be updated with these spellings.')
      .waitFor();
    assert.equal(await draft.locator('pre').count(), 0);
    assert.equal(native.counters.attached, 0);
    await shot('before', aliases);
    await controls.close(owned);
    return;
  }
  await draft.getByText(/Close this application review or choose/u).waitFor();
  assert.equal(await command('prepare').isDisabled(), true);
  assert.equal(native.counters.attached, 0);
  assert.match(
    await draft.locator('pre').last().textContent(),
    /PostgreSQL \(Postgres\)/u
  );
  if (workplaceAlias) {
    assert.deepEqual(await draft.locator('pre').allTextContents(), [
      fixture.beforeAbout,
      `${fixture.beforeAbout}\n\nTechnical Skills\nTechnologies:\nPostgreSQL (Postgres)`,
    ]);
  }
  if (managed) {
    assert.equal(native.provider.url(), 'about:blank');
    await shot('review', aliases);
  } else if (separate) {
    const slot = draft.locator('[data-application-alias-editor-slot]');
    await slot.fill('jobs');
    assert.equal(await command('prepare').isDisabled(), true);
    await slot.fill('cv-editor');
    await shot('review', aliases);
  } else {
    await shot('review', aliases);
    await controls.close(owned);
    assert.equal(await action('close').isDisabled(), true);
  }
  await waitForCvSaveObservation({
    page,
    button: command(managed ? 'open-editor' : 'prepare'),
    receipt: receipt('awaiting-save'),
    counters: native.counters,
  });
  if (separate) {
    assert.equal(await action('close').isEnabled(), true);
    assert.equal(owned.isClosed(), false);
    const state = await receipt('awaiting-save').innerText();
    assert(state.includes(managed ? 'cv-aliases' : 'cv-editor'));
    await shot('awaiting', aliases);
  }
  assert.equal(
    await native.provider.evaluate(() => globalThis.fixtureSaves),
    0
  );
  assert.equal(native.exportReads(), 0);
  const text = native.provider.locator('textarea');
  const edited = `${await text.inputValue()}\nThe owner revised this text.`;
  assert.match(edited, /PostgreSQL \(Postgres\)/u);
  await text.fill(edited);
  await native.provider.locator('[data-qa="resume-partial-edit-save"]').click();
  await receipt('saved').waitFor();
  const snapshots = await fixture.store.get('jobs-cv-snapshots:jobs');
  assert.equal(snapshots.snapshots[0].cv.about, edited);
  assert.equal(
    await native.provider.evaluate(() => globalThis.fixtureSaves),
    1
  );
  assert.equal(native.exportReads(), 1);
  assert.equal(native.counters.detached, 1);
  if (separate) {
    assert.equal(owned.isClosed(), false);
    assert.deepEqual(
      await owned.evaluate(() => [
        globalThis.applicationEntries,
        globalThis.applicationAttempts,
      ]),
      [0, 0]
    );
    await controls.close(owned);
  }
  await page.reload();
  await page
    .locator('[data-cv-preparation] [data-cv-preparation-state="saved"]')
    .waitFor();
  await controls.select('[data-application-resume-aliases="review"]');
  await receipt('saved').waitFor();
  await shot('saved', aliases);
};

export const verifyNativeApplicationResumeComparison = async (
  browser,
  {
    screenshots,
    before = false,
    mixedRequirements = !before,
    previousClassifier = false,
    beforeAliases = false,
    aliasDraft = !before && !previousClassifier && !beforeAliases,
    aliasDraftBefore = false,
    aliasDraftScreenshots,
    separateAliasEditor = 'managed',
    separateAliasEditorBefore = false,
    workplaceAlias = true,
    workplaceAliasBefore = false,
  } = {}
) => {
  const fixture = await applicationResumeComparisonFixture(browser, {
    mixedRequirements,
    aliasDraft: aliasDraft && !aliasDraftBefore,
    workplaceAlias,
    managedEditor:
      separateAliasEditor === 'managed' && !separateAliasEditorBefore,
  });
  const controls = applicationPanelBrowser(fixture);
  const { page, panel, action } = controls;
  const shot = controls.screenshot(
    screenshots,
    beforeAliases
      ? 'resume-aliases'
      : previousClassifier
        ? 'previous-classifier'
        : 'resume-comparison'
  );
  try {
    if (separateAliasEditorBefore) {
      await routePublishedWebBundle(
        page,
        separateAliasEditorBefore === 'managed'
          ? 'a74b5da6cf0570da6760cebfb7761251598c0db0'
          : 'cc84f0fa31522b797ac747fc08c327d8e57a0530',
        [
          'js/src/web/application-alias-review-view.js',
          'js/src/web/locales/en-application.js',
        ]
      );
    }
    if (before) {
      await routePublishedWebBundle(page, '80a5d5b2', [
        'js/src/web/application-panel.js',
        'js/src/web/application-state.js',
      ]);
    }
    if (beforeAliases) {
      await routePublishedWebBundle(
        page,
        '5e9e791ac3edf92d57861c331f5468ca61593e25',
        [
          'js/src/web/application-panel.js',
          'js/src/web/application-resume-comparison-view.js',
        ]
      );
    }
    if (aliasDraftBefore) {
      await routePublishedWebBundle(
        page,
        '80cf520fbbb5c6f713650b825465393d554cd4bb',
        [
          'js/src/web/application-panel.js',
          'js/src/web/application-resume-comparison-view.js',
        ]
      );
    }
    await controls.select();
    await panel
      .locator('[data-application-option="applicationSearchUrl"]')
      .fill(fixture.searchUrl);
    await action('start').click();
    const ready = panel.locator('[data-application-state="ready"]');
    await ready.waitFor();
    const receipt = ready.locator('..');
    const comparison = panel.locator(
      '[data-application-resume-comparison="compared"]'
    );
    const aliases = panel.locator('[data-application-resume-aliases="review"]');
    const owned = nativeApplicationForm(browser, 'https://hh.ru/vacancy/123');
    await controls.phone();
    if (before) {
      assert.equal(await comparison.count(), 0);
      await shot('before', receipt);
    } else {
      await comparison.waitFor();
      assert.equal(
        await comparison.locator('dd').nth(0).innerText(),
        'PostgreSQL'
      );
      assert.deepEqual(
        (await comparison.locator('dd').allTextContents()).slice(1, 3),
        previousClassifier
          ? ['None', 'React Native, Docker']
          : ['React Native', 'Docker']
      );
      if (beforeAliases) {
        assert.equal(await aliases.count(), 0);
        await shot('before', receipt);
      } else {
        await aliases.waitFor();
        assert.deepEqual(await aliases.locator('li').allTextContents(), [
          'PostgreSQL (Postgres)',
        ]);
        await shot('after', receipt);
        await controls.locales('[data-application-resume-aliases="review"]');
      }
    }
    assert.deepEqual(
      await owned.evaluate(() => [
        globalThis.applicationEntries,
        globalThis.applicationAttempts,
      ]),
      [0, 0]
    );
    if (aliasDraftBefore) {
      assert.equal(
        await aliases.locator('[data-application-alias-review]').count(),
        0
      );
      await controls.screenshot(aliasDraftScreenshots, 'application-about')(
        'before',
        aliases
      );
    }
    if (separateAliasEditorBefore) {
      const alias = aliases.locator('[data-application-alias-review]');
      await alias.locator('[data-application-alias-action="review"]').click();
      await alias
        .locator('[data-application-alias-action="prepare"]')
        .waitFor();
      const managed = separateAliasEditorBefore === 'managed';
      assert.equal(
        await alias.locator('[data-application-alias-editor-slot]').count(),
        Number(managed)
      );
      assert.equal(
        await alias
          .locator('[data-application-alias-action="open-editor"]')
          .count(),
        0
      );
      assert.equal(
        await alias
          .locator('[data-application-alias-action="prepare"]')
          .isDisabled(),
        true
      );
      await controls.screenshot(aliasDraftScreenshots, 'application-about')(
        'before',
        aliases
      );
      await controls.close(owned);
    } else if (aliasDraft && !aliasDraftBefore) {
      await verifyAliasDraft(fixture, controls, aliases, owned, {
        shots: aliasDraftScreenshots,
        separate: separateAliasEditor,
        workplaceAlias,
        workplaceAliasBefore,
      });
    } else {
      await controls.close(owned);
    }
    return {
      comparison: !before,
      entries: 0,
      submissions: 0,
      liveProvider: false,
    };
  } finally {
    await fixture.close();
  }
};
