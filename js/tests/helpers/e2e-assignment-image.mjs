import { readFile } from 'node:fs/promises';
import { assert } from './e2e-chat.mjs';
import { closeFormReview, decoded, openFormPlan } from './e2e-form-review.mjs';
import {
  assignmentImageText,
  readAssignmentImageFixture,
} from '../../../experiments/issue-56/assignment-image-fixture.mjs';
import { seedAssignmentAnswers } from '../../../experiments/issue-56/forms-assignment-fixture.mjs';

const before = process.env.FORMS_ASSIGNMENT_IMAGE_SCREENSHOTS === 'before';
const screenshots = process.env.FORMS_ASSIGNMENT_IMAGE_SCREENSHOTS === 'after';
const capture = async (page, locator, state) => {
  await locator.scrollIntoViewIfNeeded();
  await page.screenshot({
    path: `docs/screenshots/issue-56-assignment-image-${state}.png`,
  });
};
const click = async (page, button, action) => {
  const pending = page.waitForResponse((response) =>
    response.url().endsWith(`/api/forms/assignment/${action}`)
  );
  await button.click();
  return decoded(await pending);
};

export const verifyLinkedAssignmentImage = async ({
  page,
  store,
  fixture,
  owned,
  sourceReads,
  publication,
  until,
}) => {
  await seedAssignmentAnswers(store);
  const url = new URL('/assignment-linked-image', fixture.url).href;
  const sourceUrl = new URL('/image-source-redirect', fixture.url).href;
  const resolved = new URL('/image-instructions.png', fixture.url).href;
  await openFormPlan(page, url, 'qa-profile:forms-fixture');
  const owner = owned.at(-1);
  const control = page.locator(
    '[data-form-assignment] [data-assignment-publisher]'
  );
  const draft = control.locator('[data-action="draft-assignment"]');
  const inspect = control.locator('[data-action="inspect-assignment-source"]');
  const modelCalls = publication.state.modelCalls.length;
  const reads = sourceReads.length;
  const error = control.locator('[data-assignment-publish-error]');
  try {
    await control
      .locator('[data-assignment-publish-input="target"]')
      .fill('fixture-owner/image-task');
    await control
      .locator('[data-assignment-publish-input="detected-source"]')
      .selectOption(sourceUrl);
    const refused = await click(page, draft, 'draft');
    assert(
      refused.code ===
        (before
          ? 'assignment-source-unreadable'
          : 'assignment-image-review-required'),
      'unreviewed image refuses before drafting'
    );
    assert(
      publication.state.modelCalls.length === modelCalls,
      'refusal keeps the model idle'
    );
    await error.waitFor();
    if (before) {
      await page.setViewportSize({ width: 390, height: 844 });
      await capture(page, error, 'before');
      return;
    }
    const result = await click(page, inspect, 'sources');
    const { evidence, preview } = result.documents[0];
    assert(
      result.ok &&
        evidence.requestedUrl === sourceUrl &&
        evidence.url === resolved,
      'exact redirect evidence'
    );
    const review = control.locator('[data-assignment-image-review]');
    await review.locator('img').waitFor();
    const field = review.locator('textarea');
    await page.waitForFunction(
      (node) => !node.disabled,
      await field.elementHandle()
    );
    assert(
      await draft.isDisabled(),
      'captured image without the transcription holds draft'
    );
    assert(
      (await review.locator('img').getAttribute('src')) ===
        `data:image/png;base64,${preview}`,
      'owned preview uses the exact attachment bytes'
    );
    assert(
      publication.state.modelCalls.length === modelCalls,
      'inspection keeps the model idle'
    );
    if (screenshots) {
      await page.setViewportSize({ width: 390, height: 844 });
      await capture(page, review, 'review');
    }
    await field.fill(assignmentImageText);
    const replacement = await readFile(
      new URL(
        '../../../docs/screenshots/issue-56-workplace-alias/phone.png',
        import.meta.url
      )
    );
    fixture.setAssignmentImage(replacement);
    const changed = await click(page, draft, 'draft');
    assert(
      changed.code === 'assignment-source-changed' &&
        publication.state.modelCalls.length === modelCalls,
      'changed image cannot reuse the reviewed text'
    );
    fixture.setAssignmentImage(await readAssignmentImageFixture());
    const accepted = await click(page, draft, 'draft');
    const saved = accepted.draft?.sourceEvidence;
    assert(
      accepted.ok &&
        saved.scope === 'reviewed-image-text' &&
        saved.image.sha256 === evidence.image.sha256,
      'draft is bound to the reviewed image'
    );
    const link = control.locator('[data-assignment-source-evidence] a');
    await link.waitFor();
    assert(
      (await link.getAttribute('href')) === resolved,
      'review preserves the resolved image URL'
    );
    assert(
      JSON.parse(publication.state.modelCalls.at(-1).prompt).linkedInstructions
        .text === assignmentImageText,
      'exact reviewed transcription reaches the model'
    );
    assert(
      !JSON.stringify(accepted).includes(preview),
      'draft receipt excludes image bytes'
    );
    if (screenshots) {
      await capture(page, link, 'after');
    }
    assert(
      await page.evaluate(
        () =>
          globalThis.document.documentElement.scrollWidth <=
          globalThis.innerWidth
      ),
      'image review fits the viewport'
    );
    assert(
      fixture.submits === 0 && !publication.state.calls.includes('create'),
      'no repository creation or employer submissions'
    );
    assert(
      sourceReads.length === reads + 4 &&
        sourceReads.slice(reads).every(({ closed }) => closed),
      'all four source sessions close'
    );
    console.log(
      '[assignment-image]',
      JSON.stringify({
        modelCalls: 1,
        refusals: 2,
        reads: 4,
        closed: true,
        submissions: 0,
      })
    );
  } finally {
    await closeFormReview(page, until, 'image assignment review closed');
    assert(owner.closed, 'the owned form browser closes');
  }
};
