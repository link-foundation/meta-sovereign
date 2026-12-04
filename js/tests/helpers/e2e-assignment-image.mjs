import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { assert } from './e2e-chat.mjs';
import { closeFormReview, decoded, openFormPlan } from './e2e-form-review.mjs';
import {
  assignmentImageText,
  assignmentRussianImageText,
  assignmentSecondScanText,
  readAssignmentGifFixture,
  readAssignmentImageFixture,
  readAssignmentPhotoFixture,
  readAssignmentRussianImageFixture,
  readAssignmentWebpFixture,
} from '../../../experiments/issue-56/assignment-image-fixture.mjs';
import { seedAssignmentAnswers } from '../../../experiments/issue-56/forms-assignment-fixture.mjs';
import { readAssignmentMultiPageScanFixture } from '../../../experiments/issue-56/assignment-pdf-fixture.mjs';

import { assignmentDocxImageFixture } from '../../../experiments/issue-56/assignment-docx-fixture.mjs';

const before = process.env.FORMS_ASSIGNMENT_IMAGE_SCREENSHOTS === 'before';
const screenshots = process.env.FORMS_ASSIGNMENT_IMAGE_SCREENSHOTS === 'after';
const capture = async (page, locator, format, state) => {
  await locator.scrollIntoViewIfNeeded();
  const label =
    { scan: 'scan-pages', 'scan-ocr': 'scan-pages-ocr' }[format] ?? format;
  await page.screenshot({
    path: `docs/screenshots/issue-56-assignment-${label}-${state}.png`,
  });
};
const click = async (page, button, action, step = action) => {
  const matches = (item) =>
    item.url().endsWith(`/api/forms/assignment/${action}`);
  const debug = process.env.CI_RESUME_INPUT_DEBUG === '1';
  let requestState = 'not-seen';
  const observe = (request) => {
    if (matches(request)) {
      requestState = 'pending';
    }
  };
  const failed = (request) => {
    if (matches(request)) {
      requestState = 'failed';
    }
  };
  if (debug) {
    page.on('request', observe);
    page.on('requestfailed', failed);
  }
  try {
    const [response] = await Promise.all([
      page.waitForResponse(matches),
      button.click(),
    ]);
    requestState = response.status();
    return await decoded(response);
  } catch (error) {
    if (debug) {
      const controls = await button
        .evaluateAll((buttons) =>
          buttons.slice(0, 3).map((node) => ({
            disabled: node.matches(':disabled'),
            focused: document.activeElement === node,
          }))
        )
        .catch(() => []);
      console.error(
        '[assignment-image-action]',
        JSON.stringify({ step, requestState, controls })
      );
    }
    throw new Error(`Assignment ${step}: ${error.message}`, { cause: error });
  } finally {
    if (debug) {
      page.off('request', observe);
      page.off('requestfailed', failed);
    }
  }
};

const verifyRecognition = async (page, review, draft, fingerprint, format) => {
  const russian = format === 'russian-image';
  const expectedText = russian
    ? assignmentRussianImageText
    : 'Assess the warehouse inventory process.';
  const ownerText = russian ? assignmentRussianImageText : assignmentImageText;
  const field = review.locator('textarea');
  const recognize = review.locator(
    '[data-action="recognize-assignment-image"]'
  );
  const use = review.locator('[data-action="use-assignment-image-suggestion"]');
  const suggestion = review.locator('[data-assignment-image-suggestion]');
  assert(
    (await recognize.count()) === 1,
    'recognition is available for the preview'
  );
  if (russian) {
    const language = review.locator('[data-assignment-recognition-language]');
    if (
      process.env.FORMS_ASSIGNMENT_OCR_SCREENSHOT === '1' &&
      !(await language.count())
    ) {
      await page.setViewportSize({ width: 390, height: 844 });
      await capture(page, review, format, 'ocr-before');
    }
    assert((await language.count()) === 1, 'recognition can read Russian text');
    await language.selectOption('rus');
  }
  await field.fill(ownerText);
  const recognized = await click(page, recognize, 'sources');
  assert(
    recognized.ok &&
      recognized.documents[0].suggestion.fingerprint === fingerprint &&
      recognized.documents[0].suggestion.language === (russian ? 'rus' : 'eng'),
    'suggestion binds the exact inspected image'
  );
  await suggestion.waitFor();
  const observedText = await suggestion.textContent();
  assert(
    observedText.includes(expectedText) &&
      (format !== 'scan' || observedText.includes(assignmentSecondScanText)) &&
      (await field.inputValue()) === ownerText &&
      (await use.isDisabled()),
    'recognized text cannot overwrite an existing owner transcription'
  );
  await field.fill('');
  assert(await draft.isDisabled(), 'suggestion alone holds the draft');
  if (process.env.FORMS_ASSIGNMENT_OCR_SCREENSHOT === '1') {
    await page.setViewportSize({ width: 390, height: 844 });
    await capture(page, suggestion, `${format}-ocr`, 'suggestion');
  }
  await use.click();
  assert(
    (await field.inputValue()) === (await suggestion.textContent()),
    'copy explicitly moves the suggestion into the editable review field'
  );
  console.log(
    `[assignment-${format}-ocr] suggestion matched and kept owner text`
  );
};

const closeScanReview = async (page, until) => {
  const release = Promise.withResolvers();
  let refreshing = false;
  const matchesListing = (url) => url.pathname === '/api/forms/sessions';
  const holdListing = async (route) => {
    refreshing = true;
    await release.promise;
    await route.continue();
  };
  await page.route(matchesListing, holdListing);
  try {
    await closeFormReview(
      page,
      until,
      'acknowledged scan close clears the card before list refresh'
    );
    assert(
      await page.locator('[data-action="open-form-review"]').isEnabled(),
      'the slot can reopen before the list refresh completes'
    );
    await until(() => refreshing, 'background session list refresh requested');
    if (process.env.FORMS_SCAN_CLOSE_SCREENSHOT === '1') {
      await capture(
        page,
        page.locator('[data-form-reviews]'),
        'scan-close',
        'after'
      );
    }
    console.log(
      '[assignment-scan-close] acknowledged close cleared the card while the list was pending'
    );
  } finally {
    release.resolve();
    await page.unroute(matchesListing, holdListing);
  }
};

const finishImageReview = async ({ page, until, owner, format, failed }) => {
  try {
    if (format === 'scan' && !failed && !before) {
      await closeScanReview(page, until);
    } else {
      await closeFormReview(page, until, 'image assignment review closed');
    }
    assert(owner.closed, 'the owned form browser closes');
  } catch (error) {
    if (!failed) {
      throw error;
    }
    console.error(`[assignment-${format}-cleanup] ${error.message}`);
  }
};

const images = {
  image: {
    type: 'image/png',
    extension: 'png',
    read: readAssignmentImageFixture,
    replacement: () =>
      readFile(
        new URL(
          '../../../docs/screenshots/issue-56-workplace-alias/phone.png',
          import.meta.url
        )
      ),
  },
  'russian-image': {
    type: 'image/png',
    extension: 'png',
    read: readAssignmentRussianImageFixture,
    replacement: readAssignmentImageFixture,
  },
  photo: {
    type: 'image/jpeg',
    extension: 'jpg',
    read: readAssignmentPhotoFixture,
    replacement: async () => {
      const jpeg = await readAssignmentPhotoFixture();
      jpeg[14] ^= 1; // Change only the horizontal density of the generated JFIF.
      return jpeg;
    },
  },
  webp: {
    type: 'image/webp',
    extension: 'webp',
    read: readAssignmentWebpFixture,
    replacement: () => readAssignmentWebpFixture(true),
  },
  gif: {
    type: 'image/gif',
    extension: 'gif',
    read: readAssignmentGifFixture,
    replacement: async () => {
      const gif = await readAssignmentGifFixture();
      return Buffer.concat([
        gif.subarray(0, -1),
        Buffer.from([0x21, 0xfe, 1, 0x41, 0, 0x3b]),
      ]);
    },
  },
  'word-image': {
    type: 'image/png',
    extension: 'docx',
    hashField: 'docxSha256',
    label: 'Reviewed Word picture transcription',
    read: async () =>
      assignmentDocxImageFixture(await readAssignmentImageFixture()),
    replacement: async () =>
      assignmentDocxImageFixture(await readAssignmentImageFixture(), {
        label: 'Updated drawing name',
      }),
  },
  scan: {
    type: 'image/png',
    hashField: 'pdfSha256',
    label: 'Reviewed PDF scan transcription',
    extension: 'pdf',
    read: readAssignmentMultiPageScanFixture,
    replacement: async () => {
      const pdf = await readAssignmentMultiPageScanFixture();
      return Buffer.concat([pdf, Buffer.from('\n% Updated fixture source\n')]);
    },
  },
};

const verifyImage = async (
  { page, store, fixture, owned, sourceReads, publication, until },
  format
) => {
  await seedAssignmentAnswers(store);
  const image = images[format];
  const ownerText =
    format === 'russian-image'
      ? assignmentRussianImageText
      : format === 'scan'
        ? `${assignmentImageText}\n${assignmentSecondScanText}`
        : assignmentImageText;
  const path = `/${format}-instructions.${image.extension}`;
  if (image.hashField) {
    fixture.setAssignmentImage(await image.read(), path);
  }
  const url = new URL(`/assignment-linked-${format}`, fixture.url).href;
  const sourceUrl = new URL(`/${format}-source-redirect`, fixture.url).href;
  const resolved = new URL(path, fixture.url).href;
  const publicationCalls = publication.state.calls.length;
  const submissions = fixture.submits;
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
  let failed = false;
  try {
    await control
      .locator('[data-assignment-publish-input="target"]')
      .fill(`fixture-owner/${format}-task`);
    await control
      .locator('[data-assignment-publish-input="detected-source"]')
      .selectOption(sourceUrl);
    const refused = await click(page, draft, 'draft', 'unreviewed draft');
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
      await capture(page, error, format, 'before');
      return;
    }
    const result = await click(page, inspect, 'sources');
    const { evidence, preview } = result.documents[0];
    const containerDigest = image.hashField
      ? createHash('sha256')
          .update(await image.read())
          .digest('hex')
      : undefined;
    assert(
      result.ok &&
        evidence.requestedUrl === sourceUrl &&
        evidence.url === resolved &&
        evidence.image.type === image.type &&
        evidence.image[image.hashField] === containerDigest,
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
        `data:${image.type};base64,${preview}`,
      'preview renders the captured image'
    );
    if (format === 'scan') {
      assert(
        (await review.locator('img').getAttribute('height')) === '380',
        'preview contains both full scan pages'
      );
    }
    assert(
      publication.state.modelCalls.length === modelCalls,
      'inspection keeps the model idle'
    );
    if (screenshots) {
      await page.setViewportSize({ width: 390, height: 844 });
      await capture(page, review, format, 'review');
    }
    const recognize = ['image', 'russian-image', 'scan'].includes(format);
    if (recognize) {
      await verifyRecognition(
        page,
        review,
        draft,
        evidence.fingerprint,
        format
      );
    }
    await field.fill(ownerText);
    fixture.setAssignmentImage(await image.replacement(), path);
    const changed = await click(page, draft, 'draft', 'changed-source draft');
    assert(
      changed.code === 'assignment-source-changed' &&
        publication.state.modelCalls.length === modelCalls,
      'changed image cannot reuse the reviewed text'
    );
    fixture.setAssignmentImage(await image.read(), path);
    const accepted = await click(page, draft, 'draft', 'reviewed-source draft');
    const saved = accepted.draft?.sourceEvidence;
    assert(
      accepted.ok &&
        saved.scope === 'reviewed-image-text' &&
        saved.image.sha256 === evidence.image.sha256 &&
        saved.image[image.hashField] === containerDigest,
      'draft is bound to the reviewed image'
    );
    const link = control.locator('[data-assignment-source-evidence] a');
    await link.waitFor();
    assert(
      (await link.getAttribute('href')) === resolved,
      'review preserves the resolved image URL'
    );
    if (image.label) {
      assert(
        (await link.textContent()).startsWith(image.label),
        'draft displays the reviewed document type'
      );
    }
    assert(
      JSON.parse(publication.state.modelCalls.at(-1).prompt).linkedInstructions
        .text === ownerText,
      'exact reviewed transcription reaches the model'
    );
    assert(
      !JSON.stringify(accepted).includes(preview),
      'draft receipt excludes image bytes'
    );
    if (screenshots) {
      await capture(page, link, format, 'after');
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
      fixture.submits === submissions &&
        !publication.state.calls
          .slice(publicationCalls)
          .some((call) =>
            ['create', 'seed', 'create-issue', 'update-issue'].includes(call)
          ),
      'image review adds no repository writes or employer submissions'
    );
    const expectedReads = recognize ? 5 : 4;
    assert(
      sourceReads.length === reads + expectedReads &&
        sourceReads.slice(reads).every(({ closed }) => closed),
      'all source sessions close'
    );
    console.log(
      `[assignment-${format}]`,
      JSON.stringify({
        modelCalls: 1,
        refusals: 2,
        reads: expectedReads,
        closed: true,
        submissions: 0,
      })
    );
  } catch (error) {
    failed = true;
    console.error(`[assignment-${format}] ${error.message}`);
    throw error;
  } finally {
    await finishImageReview({ page, until, owner, format, failed });
  }
};

export const verifyLinkedAssignmentImage = (context) =>
  verifyImage(context, 'image');
export const verifyLinkedRussianAssignmentImage = (context) =>
  verifyImage(context, 'russian-image');
export const verifyLinkedAssignmentPhoto = (context) =>
  verifyImage(context, 'photo');
export const verifyLinkedAssignmentWebp = (context) =>
  verifyImage(context, 'webp');
export const verifyLinkedAssignmentGif = (context) =>
  verifyImage(context, 'gif');
export const verifyLinkedAssignmentScan = (context) =>
  verifyImage(context, 'scan');

export const verifyLinkedAssignmentWordImage = (context) =>
  verifyImage(context, 'word-image');
