import assert from 'node:assert/strict';
import { saveAnswerRule } from '../../src/automation/question-store.js';
import { questionBrowserUi } from './question-browser-ui.mjs';
import { openQuestionDisclosure } from './question-preview.mjs';
import { decoded } from './e2e-form-review.mjs';
import { assertViewportFits } from './e2e-viewport.mjs';
import {
  templateExample as example,
  exactBoundaryExample,
  templateAddressExamples,
  templateBareAddressExamples,
  templateArabicQuestionExample,
  templateAssessmentExample,
  templateMeetingExample,
  templateBoundaryExample,
  templateContactExample,
  templateLinkExample,
  templatePhoneExample,
  templatePrefixExample,
  templateRequestExample,
  templateSmsExample,
  mountTemplateQuestion,
} from '../../../experiments/issue-56/question-template-fixture.mjs';

const saveQuestionTemplate = async ({ page }, example) => {
  const panel = page.locator('[data-question-controls]');
  const editor = panel.locator('[data-answer-rule]');
  await editor
    .getByLabel('Question or pattern', { exact: true })
    .fill(example.pattern);
  await editor.getByLabel('Answer', { exact: true }).fill(example.answer);
  await editor
    .getByLabel('Approved for automatic sending with this saved rule', {
      exact: true,
    })
    .check();
  const saved = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/automations/answers/save') &&
      response.request().method() === 'POST'
  );
  await editor.getByRole('button', { name: 'Save', exact: true }).click();
  assert.equal((await saved).status(), 200);
  await panel.getByText('Answer rule saved.', { exact: true }).waitFor();
};

/** Saved UI templates reach native parsing and a positively witnessed reply. */
export const verifyQuestionTemplates = async (browser, options = {}) => {
  const ui = await questionBrowserUi(browser, {
    group: 'question-templates',
    screenshots: options.screenshots,
  });
  const { fixture, page } = ui;
  try {
    await fixture.store.delete('qa-rule:experience');
    await fixture.reset({ freeText: true });
    await fixture.send.readAnswerChoices({ source: 'hh', chat: '7' });
    await fixture.page.evaluate(mountTemplateQuestion, example.question);
    await ui.open();
    await saveQuestionTemplate(ui, example);

    await ui.run(
      'saved template plans the actual native question and sends nothing during review',
      async () => {
        const pending = page.waitForResponse((response) =>
          response.url().endsWith('/api/automations/answers/browser/inspect')
        );
        await ui.inspect();
        const review = await decoded(await pending);
        assert.equal(review.plan.question, example.question);
        assert.equal(review.plan.match, 'template');
        assert.equal(review.plan.requiresReview, false);
        assert.equal(review.plan.text, example.answer);
        assert.equal(
          await ui.controls.locator('[data-browser-text-draft]').inputValue(),
          example.answer
        );
        assert.deepEqual(await fixture.stats(), {
          clicks: 0,
          textSends: 0,
          draft: '',
        });
        await ui.controls
          .locator('[data-browser-text-draft]')
          .scrollIntoViewIfNeeded();
        await ui.shot('template-review');
      }
    );

    await ui.run(
      'explicit native delivery retains the exact template answer and cannot replay after reload',
      async () => {
        const pending = page.waitForResponse((response) =>
          response.url().endsWith('/api/automations/answers/browser/reply-text')
        );
        await ui.controls.locator('[data-browser-text-send]').click();
        const receipt = await decoded(await pending);
        assert.equal(receipt.status, 'sent');
        assert.equal(receipt.outbox.receipt.text, example.answer);
        assert.equal(receipt.outbox.receipt.messageId, '102');
        await ui.status('sent').waitFor();
        await ui.open();
        await openQuestionDisclosure(ui.controls);
        await ui.status('sent').waitFor();
        assert.equal(
          await ui.controls.locator('[data-browser-text-send]').isDisabled(),
          true
        );
        assert.equal(
          await ui.controls.locator('[data-browser-text-draft]').inputValue(),
          example.answer
        );
        assert.deepEqual(await fixture.stats(), {
          clicks: 0,
          textSends: 1,
          draft: '',
        });
        await page.setViewportSize({ width: 390, height: 844 });
        await ui.controls
          .locator('[data-browser-text-draft]')
          .scrollIntoViewIfNeeded();
        await assertViewportFits(page);
        await ui.shot('template-receipt-phone');
      }
    );
    return { ...ui.result(), nativeReplies: 1, liveProvider: false };
  } finally {
    await ui.close();
  }
};

const verifyTemplateGuard = async (
  browser,
  example,
  kind,
  { screenshots, before = false } = {}
) => {
  const ui = await questionBrowserUi(browser, {
    group: `question-template-${kind}`,
    screenshots,
  });
  const { fixture, page } = ui;
  try {
    await fixture.store.delete('qa-rule:experience');
    await fixture.reset({ freeText: true });
    await fixture.send.readAnswerChoices({ source: 'hh', chat: '7' });
    await fixture.page.evaluate(mountTemplateQuestion, example.question);
    if (kind === 'assessment') {
      await saveAnswerRule(fixture.store, {
        id: example.id,
        question: example.pattern,
        answers: [{ text: example.answer, approved: true, count: 0 }],
      });
    }
    await ui.open();
    if (kind !== 'assessment') {
      await saveQuestionTemplate(ui, example);
    }
    await ui.run(
      `an additional native question ${kind} requires fresh review`,
      async () => {
        const pending = page.waitForResponse((response) =>
          response.url().endsWith('/api/automations/answers/browser/inspect')
        );
        await ui.inspect();
        const review = await decoded(await pending);
        assert.equal(review.plan.question, example.question);
        assert.equal(review.plan.requiresReview, !before);
        const protectedMatch =
          example.reviewMatch ??
          (kind === 'link' || kind === 'contact'
            ? 'approximate'
            : 'unanswered');
        assert.equal(
          review.plan.match,
          before ? (example.beforeMatch ?? 'template') : protectedMatch
        );
        if (
          [
            'arabic-question',
            'assessment',
            'boundary',
            'exact-boundary',
            'ipv6',
            'meeting',
            'phone',
            'prefix',
          ].includes(kind)
        ) {
          const draft = ui.controls.locator('[data-browser-text-draft]');
          assert.equal(await draft.inputValue(), before ? example.answer : '');
          assert.equal(
            await ui.controls.locator('[data-browser-text-send]').isDisabled(),
            !before
          );
        }
        assert.deepEqual(await fixture.stats(), {
          clicks: 0,
          textSends: 0,
          draft: '',
        });
        const label = {
          exact: 'Exact match',
          template: 'Pattern match',
          approximate: 'Approximate match',
          unanswered: 'No matching answer',
        }[review.plan.match];
        const matchLabel = ui.controls.getByText(label, { exact: true });
        await matchLabel.scrollIntoViewIfNeeded();
        const phase = before ? 'before' : 'after';
        await ui.shot(`${kind}-guard-${phase}`);
        await page.setViewportSize({ width: 390, height: 844 });
        await matchLabel.scrollIntoViewIfNeeded();
        await assertViewportFits(page);
        await ui.shot(`${kind}-guard-${phase}-phone`);
      }
    );
    const receipt = {
      'arabic-question': 'arabicQuestionRequiresReview',
      assessment: 'assessmentRequiresReview',
      'bare-ipv6': 'bareIpv6DestinationRequiresReview',
      boundary: 'separateQuestionRequiresReview',
      contact: 'bareEmailRequiresReview',
      'exact-boundary': 'exactBoundaryRequiresReview',
      ipv6: 'ipv6DestinationRequiresReview',
      link: 'newLinkRequiresReview',
      meeting: 'meetingRequiresReview',
      phone: 'visiblePhoneRequiresReview',
      prefix: 'suffixRequestRequiresReview',
      request: 'newRequestRequiresReview',
      sms: 'smsDestinationRequiresReview',
    }[kind];
    return {
      ...ui.result(),
      [receipt]: !before,
      nativeSends: 0,
      liveProvider: false,
    };
  } finally {
    await ui.close();
  }
};

export const verifyTemplateArabicQuestionGuards = (browser, options) =>
  verifyTemplateGuard(
    browser,
    templateArabicQuestionExample,
    'arabic-question',
    options
  );

export const verifyExactQuestionBoundary = (browser, options) =>
  verifyTemplateGuard(browser, exactBoundaryExample, 'exact-boundary', options);

export const verifyTemplateLinkGuards = (browser, options) =>
  verifyTemplateGuard(browser, templateLinkExample, 'link', options);

export const verifyTemplateContactGuards = (browser, options) =>
  verifyTemplateGuard(browser, templateContactExample, 'contact', options);

export const verifyTemplatePhoneGuards = (browser, options) =>
  verifyTemplateGuard(browser, templatePhoneExample, 'phone', options);

export const verifyTemplateRequestGuards = (browser, options) =>
  verifyTemplateGuard(browser, templateRequestExample, 'request', options);

export const verifyTemplateAssessmentGuards = (browser, options) =>
  verifyTemplateGuard(
    browser,
    templateAssessmentExample,
    'assessment',
    options
  );

export const verifyTemplateMeetingGuards = (browser, options) =>
  verifyTemplateGuard(browser, templateMeetingExample, 'meeting', options);

export const verifyTemplateBoundaryGuards = (browser, options) =>
  verifyTemplateGuard(browser, templateBoundaryExample, 'boundary', options);

export const verifyTemplatePrefixGuards = (browser, options) =>
  verifyTemplateGuard(browser, templatePrefixExample, 'prefix', options);

export const verifyTemplateIpv6Guards = (browser, options) =>
  verifyTemplateGuard(browser, templateAddressExamples[1], 'ipv6', options);

export const verifyTemplateBareIpv6Guards = (browser, options) =>
  verifyTemplateGuard(
    browser,
    templateBareAddressExamples[1],
    'bare-ipv6',
    options
  );

export const verifyTemplateSmsGuards = (browser, options) =>
  verifyTemplateGuard(browser, templateSmsExample, 'sms', options);
