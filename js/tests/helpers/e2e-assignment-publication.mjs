import { assert } from './e2e-chat.mjs';
import {
  openFormPlan,
  planCurrent,
  closeFormReview,
  decoded,
} from './e2e-form-review.mjs';
import { seedAssignmentAnswers } from '../../../experiments/issue-56/forms-assignment-fixture.mjs';
import { readAnswerModel } from '../../src/automation/answer-model-config.js';
import { verifyAssignmentHandoff } from './e2e-assignment-handoff.mjs';
import { encodeWire, LINO_TEXT } from '../../src/transport/lino.js';
import {
  assignmentSourceMarkdown,
  instructionText,
} from '../../../experiments/issue-56/assignment-source-fixture.mjs';
import { PDF_INSTRUCTION_PAGES } from '../../../experiments/issue-56/assignment-pdf-fixture.mjs';
import {
  DOCX_INSTRUCTIONS,
  DOCX_LINK_LABEL,
} from '../../../experiments/issue-56/assignment-docx-fixture.mjs';
import {
  vacancyId,
  vacancyUrl,
} from '../../../experiments/issue-56/assignment-vacancy-fixture.mjs';

const layouts = async (page, state, locator) => {
  for (const [layout, width, height] of [
    ['desktop', 1200, 800],
    ['mobile', 390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(
      (expected) => globalThis.innerWidth === expected,
      width
    );
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          globalThis.requestAnimationFrame(() =>
            globalThis.requestAnimationFrame(resolve)
          );
        })
    );
    await locator.evaluate((node) =>
      node.scrollIntoView({ block: 'center', behavior: 'instant' })
    );
    await page.waitForFunction(
      (node) => {
        const bounds = node.getBoundingClientRect();
        return (
          bounds.width > 0 &&
          bounds.height > 0 &&
          bounds.bottom > 0 &&
          bounds.top < globalThis.innerHeight
        );
      },
      await locator.elementHandle()
    );
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          globalThis.requestAnimationFrame(() =>
            globalThis.requestAnimationFrame(resolve)
          );
        })
    );
    if (
      process.env.ASSIGNMENT_PUBLICATION_SCREENSHOTS === '1' ||
      process.env.ASSIGNMENT_PUBLICATION_BEFORE === '1' ||
      (process.env.FORMS_ASSIGNMENT_GRAPH_SCREENSHOTS === '1' &&
        state.startsWith('graph-')) ||
      (process.env.ASSIGNMENT_VACANCY_SCREENSHOTS === '1' &&
        state.startsWith('vacancy-')) ||
      (process.env.ASSIGNMENT_LANGUAGE_SCREENSHOTS === '1' &&
        state.startsWith('language-')) ||
      (process.env.ASSIGNMENT_ACTIVE_REVIEW_SCREENSHOTS === '1' &&
        state.startsWith('active-review-')) ||
      (['markdown', 'pdf', 'attachment', 'docx', 'docx-links'].includes(
        process.env.FORMS_ASSIGNMENT_LINKED_SCREENSHOTS
      ) &&
        state.startsWith(
          `linked-${process.env.FORMS_ASSIGNMENT_LINKED_SCREENSHOTS}-`
        ))
    ) {
      await page.screenshot({
        path: `docs/screenshots/issue-56-assignment-source-${state}-${layout}.png`,
      });
    }
    assert(
      await page.evaluate(
        () =>
          globalThis.document.documentElement.scrollWidth <=
          globalThis.innerWidth
      ),
      'publisher fits viewport'
    );
  }
  await page.setViewportSize({ width: 1200, height: 800 });
};
const response = (page, action) =>
  page.waitForResponse((value) =>
    value.url().endsWith(`/api/forms/assignment/${action}`)
  );
const request = async (page, control, action) => {
  const pending = response(page, action);
  await control.locator(`[data-action="${action}-assignment"]`).click();
  return decoded(await pending);
};
const vacancyInput = (control) =>
  control.locator('[data-assignment-publish-input="vacancy"]');

export const verifyLinkedAssignmentSourceGraph = async ({
  page,
  fixture,
  store,
  sourceReads,
  publication,
  until,
}) => {
  await seedAssignmentAnswers(store);
  const url = (path) => new URL(path, fixture.url).href;
  const root = url('/graph-root');
  const appendix = url('/graph-appendix');
  const detail = url('/graph-detail');
  const baseModelCount = publication.state.modelCalls.length;
  const baseSources = sourceReads.length;
  const baseSubmissions = fixture.submits;
  const baseRequests = fixture.requests.length;
  await openFormPlan(
    page,
    url('/assignment-linked-graph'),
    'qa-profile:forms-fixture'
  );
  const control = page.locator(
    '[data-form-assignment] [data-assignment-publisher]'
  );
  await control
    .locator('[data-assignment-publish-input="target"]')
    .fill('fixture-owner/source-graph');
  await control
    .locator('[data-assignment-publish-input="detected-source"]')
    .selectOption(root);
  const inspect = control.locator('[data-action="inspect-assignment-source"]');
  const choice = (destination) =>
    control.locator(`[data-assignment-instruction-link="${destination}"]`);
  const inspectWith = async (control, expected) => {
    const pending = response(page, 'sources');
    await control.click();
    const inspected = await decoded(await pending);
    assert(
      inspected.ok && inspected.documents.length === expected,
      `expected ${expected} inspected documents (${inspected.code ?? inspected.state})`
    );
    return inspected;
  };
  if (process.env.FORMS_ASSIGNMENT_GRAPH_BEFORE === '1') {
    const draft = await request(page, control, 'draft');
    assert(
      draft.ok &&
        !draft.draft.sourceEvidence.additional &&
        !(await inspect.count()),
      'parent offers no linked appendix selection'
    );
    await layouts(
      page,
      'graph-before',
      control.locator('[data-assignment-source-evidence]')
    );
  } else {
    await inspectWith(inspect, 1);
    await choice(appendix).waitFor();
    assert(
      (await choice(url('/graph-unselected')).count()) === 1 &&
        (await choice(url('/graph-hidden')).count()) === 0,
      'only visible task links are offered'
    );
    await layouts(
      page,
      'graph-inspected',
      control.locator('[data-assignment-instruction-links]')
    );
    const inspected = await inspectWith(choice(appendix), 2);
    assert(
      inspected.documents[1].links[0]?.url === detail,
      'appendix offers the deeper task link'
    );
    await inspectWith(choice(detail), 3);
    await choice(detail).waitFor({ state: 'detached' });
    await inspect.waitFor();
    assert(
      publication.state.modelCalls.length === baseModelCount,
      'inspection has no model or publication effect'
    );
    const draft = await request(page, control, 'draft');
    assert(
      draft.ok &&
        draft.draft.sourceEvidence.additional
          .map(({ document }) => document.url)
          .join() === [appendix, detail].join(),
      'draft evidence follows each explicitly chosen link'
    );
    const evidence = control.locator('[data-assignment-source-evidence]');
    await evidence.nth(2).waitFor();
    await layouts(page, 'graph-after', evidence.nth(1));
    const prompt = JSON.parse(publication.state.modelCalls.at(-1).prompt);
    assert(
      prompt.additionalInstructions[0].text.includes('weekly audit ledger') &&
        prompt.additionalInstructions[1].text.includes('Friday'),
      'both selected details reach the model'
    );
    assert(
      draft.draft.body.includes('weekly stock audit table') &&
        draft.draft.body.includes('each Friday'),
      'the draft returned by the fixture model includes both selected requirements'
    );
    const requests = fixture.requests
      .slice(baseRequests)
      .filter(({ url }) => url.startsWith('/graph-'))
      .map(({ url }) => url);
    assert(
      requests.join() ===
        '/graph-root,/graph-root,/graph-appendix,/graph-root,/graph-appendix,/graph-detail,/graph-root,/graph-appendix,/graph-detail',
      'only owner-selected destinations were requested'
    );
  }
  assert(
    publication.state.modelCalls.length === baseModelCount + 1,
    'one deliberate draft call'
  );
  assert(
    sourceReads.slice(baseSources).every(({ closed }) => closed),
    'all private source sessions closed'
  );
  assert(
    fixture.submits === baseSubmissions &&
      publication.state.issues.length === 0,
    'no form submission or GitHub issues'
  );
  await closeFormReview(page, until, 'source graph review closes');
};

const captureLinkedSelection = async ({
  page,
  control,
  source,
  draft,
  pick,
  sourceUrl,
  mode,
}) => {
  if (mode === 'before' && (await draft.isEnabled())) {
    const result = await request(page, control, 'draft');
    assert(
      result.ok && !result.draft.sourceEvidence,
      'parent drafts without reading the linked task'
    );
  }
  if (mode === 'after') {
    await pick.selectOption(sourceUrl);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await source.evaluate((node) =>
    node.scrollIntoView({ block: 'center', behavior: 'instant' })
  );
  await page.screenshot({
    path: `docs/screenshots/issue-56-assignment-linked-${mode}.png`,
  });
  await page.setViewportSize({ width: 1200, height: 800 });
  if (mode === 'after') {
    await source.fill('');
  }
};

const captureLinkedDocument = async (page, control, format, accepted) => {
  const status = accepted
    ? control.locator('[data-assignment-source-evidence]')
    : control.getByRole('alert');
  await status.waitFor();
  await layouts(
    page,
    `linked-${format}-${accepted ? 'accepted' : 'refused'}`,
    status
  );
};

const rejectUnreadableInstructions = async (
  page,
  control,
  source,
  unreadable
) => {
  await source.fill(unreadable);
  const refused = await request(page, control, 'draft');
  const alert = control.locator(
    '[data-assignment-publish-error="assignment-source-unreadable"]'
  );
  await alert.waitFor();
  assert(
    refused.code === 'assignment-source-unreadable' &&
      (await alert.textContent()).includes('could not be read') &&
      (await source.inputValue()) === unreadable,
    'unreadable instructions retain the URL and show a definite refusal'
  );
};

const linkedFormats = {
  html: {
    paths: ['/assignment-linked', '/source-redirect', '/instructions'],
  },
  markdown: {
    paths: [
      '/assignment-linked-markdown',
      '/markdown-source-redirect',
      '/markdown-instructions',
    ],
    expected: assignmentSourceMarkdown,
    unreadable: '/challenge',
  },
  pdf: {
    paths: [
      '/assignment-linked-pdf',
      '/pdf-source-redirect',
      '/pdf-instructions',
    ],
    expected: PDF_INSTRUCTION_PAGES.join('\n\n'),
    unreadable: '/pdf-empty-redirect',
  },
  attachment: {
    paths: [
      '/assignment-linked-attachment',
      '/attachment-source-redirect',
      '/attachment-instructions',
    ],
    expected: assignmentSourceMarkdown,
    unreadable: '/attachment-invalid-redirect',
  },
  docx: {
    paths: [
      '/assignment-linked-docx',
      '/docx-source-redirect',
      '/docx-instructions',
    ],
    expected: DOCX_INSTRUCTIONS,
    unreadable: '/docx-invalid-redirect',
  },
};

const checkLinkedRead = ({ result, sourceUrl, resolved, receipt, added }) => {
  assert(
    result.ok && result.draft.sourceEvidence.requestedUrl === sourceUrl,
    `explicit draft uses the chosen document (${result.code ?? 'ok'})`
  );
  assert(
    result.draft.sourceEvidence.url === resolved,
    'real redirect is recorded'
  );
  assert(added === 1 && receipt.closed, 'one owned document browser closes');
};

const checkAttachmentEvidence = async (control, source, resolved, format) => {
  const evidence = control.locator('[data-assignment-source-evidence] a');
  const [scope, label] = {
    pdf: ['pdf-text-layer', 'PDF text used'],
    docx: ['docx-body-text', 'Word document text used'],
    attachment: ['downloaded-document-text'],
  }[format];
  assert(
    source.scope === scope &&
      (!label || (await evidence.textContent()).includes(label)) &&
      (await evidence.getAttribute('href')) === resolved,
    `draft links to the verified ${format} source (${source.scope})`
  );
};

const closeLinkedReview = async ({ page, until, owner, format, failed }) => {
  try {
    await closeFormReview(page, until, 'linked assignment review closed');
    assert(owner.closed, 'the owned form browser closes');
  } catch (error) {
    const state = await page
      .evaluate(() => ({
        reviewCards:
          globalThis.document.querySelectorAll('[data-form-review]').length,
        error: globalThis.document
          .querySelector('[data-form-review-error]')
          ?.getAttribute('data-form-review-error'),
        closeEnabled: Array.from(
          globalThis.document.querySelectorAll('[data-review-action="close"]')
        ).some((button) => !button.disabled),
      }))
      .catch(() => null);
    console.error(
      `[assignment-linked-${format}-cleanup]`,
      JSON.stringify({ ...state, ownerClosed: owner.closed }),
      error.message
    );
    if (!failed) {
      throw error;
    }
  }
};

export const verifyLinkedAssignmentInstructions = async ({
  page,
  fixture,
  owned,
  store,
  sourceReads,
  publication,
  until,
  format = 'html',
}) => {
  await seedAssignmentAnswers(store);
  const { paths, expected, unreadable } = linkedFormats[format];
  const [url, sourceUrl, resolved] = paths.map(
    (path) => new URL(path, fixture.url).href
  );
  const reads = sourceReads.length;
  const modelCalls = publication.state.modelCalls.length;
  const plan = await openFormPlan(page, url, 'qa-profile:forms-fixture');
  const owner = owned.at(-1);
  const control = page.locator(
    '[data-form-assignment] [data-assignment-publisher]'
  );
  const source = control.locator('[data-assignment-publish-input="source"]');
  const pick = control.locator(
    '[data-assignment-publish-input="detected-source"]'
  );
  const draft = control.locator('[data-action="draft-assignment"]');
  const mode = process.env.FORMS_ASSIGNMENT_LINKED_SCREENSHOTS;
  let phase = 'select-source';
  let failed = false;
  try {
    await control
      .locator('[data-assignment-publish-input="target"]')
      .fill('fixture-owner/linked-task');
    if (['before', 'after'].includes(mode)) {
      await captureLinkedSelection({
        page,
        control,
        source,
        draft,
        pick,
        sourceUrl,
        mode,
      });
    }
    assert(
      JSON.stringify(plan.planning.assignment.instructionLinks) ===
        JSON.stringify([sourceUrl]),
      'only the visible instruction link enters the plan'
    );
    assert(
      plan.planning.proposed === 0 && (await draft.isDisabled()),
      'readable instructions are required before drafting'
    );
    await pick.selectOption(sourceUrl);
    assert(
      (await source.inputValue()) === sourceUrl && sourceReads.length === reads,
      'choosing the URL causes no navigation'
    );
    phase = 'draft-selected-source';
    const result = await request(page, control, 'draft');
    phase = 'verify-source-evidence';
    if (mode === format) {
      await captureLinkedDocument(page, control, format, result.ok);
    }
    checkLinkedRead({
      result,
      sourceUrl,
      resolved,
      receipt: sourceReads.at(-1),
      added: sourceReads.length - reads,
    });
    assert(
      publication.state.modelCalls.length === modelCalls + 1,
      'exactly one model call follows the selected read'
    );
    const prompt = publication.state.modelCalls.at(-1).prompt;
    assert(
      expected
        ? JSON.parse(prompt).linkedInstructions.text === expected
        : prompt.includes(instructionText),
      'full document requirements reach the model'
    );
    assert(
      !fixture.requests.some(({ url }) =>
        url.startsWith('/unopened-markdown-')
      ),
      'Markdown examples stay literal without loading their targets'
    );
    if (['pdf', 'attachment', 'docx'].includes(format)) {
      await checkAttachmentEvidence(
        control,
        result.draft.sourceEvidence,
        resolved,
        format
      );
    }
    if (unreadable) {
      phase = 'reject-unreadable-source';
      await rejectUnreadableInstructions(
        page,
        control,
        source,
        new URL(unreadable, url).href
      );
      assert(
        sourceReads.length === reads + 2 &&
          sourceReads.at(-1).closed &&
          publication.state.modelCalls.length === modelCalls + 1,
        'unreadable instructions close before additional model execution'
      );
    }
    phase = 'verify-owner-form';
    assert(
      (await owner.page.locator('[name="english"]').inputValue()) === '' &&
        fixture.submits === 0,
      'the form stays untouched'
    );
    console.log(
      '[assignment-linked-instructions]',
      JSON.stringify({
        format,
        links: 1,
        reads: 1,
        modelCalls: 1,
        unreadableRefusals: Number(Boolean(unreadable)),
        submissions: 0,
        sourceClosed: true,
      })
    );
  } catch (error) {
    failed = true;
    console.error(
      `[assignment-linked-${format}]`,
      JSON.stringify({
        phase,
        sourceSessions: sourceReads.slice(reads).map(({ closed }) => closed),
        modelCalls: publication.state.modelCalls.length - modelCalls,
        requests: fixture.requests
          .filter(({ url }) =>
            [...paths, unreadable].includes(url.split('?')[0])
          )
          .map(({ method, url }) => ({ method, path: url.split('?')[0] })),
      }),
      error.message
    );
    throw error;
  } finally {
    await closeLinkedReview({ page, until, owner, format, failed });
  }
};

export const verifyLinkedMarkdownInstructions = (options) =>
  verifyLinkedAssignmentInstructions({ ...options, format: 'markdown' });

export const verifyLinkedPdfInstructions = (options) =>
  verifyLinkedAssignmentInstructions({ ...options, format: 'pdf' });

export const verifyLinkedTextAttachment = (options) =>
  verifyLinkedAssignmentInstructions({ ...options, format: 'attachment' });

export const verifyLinkedDocx = (options) =>
  verifyLinkedAssignmentInstructions({ ...options, format: 'docx' });

export const verifyLinkedDocxInstructions = async ({
  page,
  fixture,
  store,
  sourceReads,
  publication,
  until,
}) => {
  await seedAssignmentAnswers(store);
  const url = (path) => new URL(path, fixture.url).href;
  const redirect = url('/docx-links-redirect');
  const resolved = url('/docx-instructions-linked');
  const detail = url('/graph-detail');
  const initialReads = sourceReads.length;
  const initialCalls = publication.state.modelCalls.length;
  const initialRequests = fixture.requests.length;
  await openFormPlan(
    page,
    url('/assignment-linked-docx-links'),
    'qa-profile:forms-fixture'
  );
  const control = page.locator(
    '[data-form-assignment] [data-assignment-publisher]'
  );
  const capture = (state, locator) =>
    layouts(page, `linked-docx-links-${state}`, locator);
  const inspect = async (control) => {
    const pending = response(page, 'sources');
    await control.click();
    return decoded(await pending);
  };
  try {
    await control
      .locator('[data-assignment-publish-input="target"]')
      .fill('fixture-owner/word-assignment');
    await control
      .locator('[data-assignment-publish-input="detected-source"]')
      .selectOption(redirect);
    const inspected = await inspect(
      control.locator('[data-action="inspect-assignment-source"]')
    );
    if (process.env.FORMS_ASSIGNMENT_WORD_LINKS_BEFORE === '1') {
      assert(
        inspected.code === 'assignment-source-unreadable',
        'parent refuses a Word hyperlink'
      );
      await capture('before', control.getByRole('alert'));
      return;
    }
    assert(
      inspected.documents?.[0]?.evidence.url === resolved,
      'exact Word download is recorded'
    );
    const links = inspected.documents[0].links;
    assert(
      links.length === 1 &&
        links[0].label === DOCX_LINK_LABEL &&
        links[0].url === detail,
      'only the authored instruction destination is exposed'
    );
    assert(
      !fixture.requests
        .slice(initialRequests)
        .some(({ url }) => url === '/graph-detail'),
      'inspection leaves the destination unopened'
    );
    const choose = control.locator(
      `[data-assignment-instruction-link="${detail}"]`
    );
    await choose.waitFor();
    await capture('review', choose);
    const selected = await inspect(choose);
    assert(
      selected.documents?.[1]?.from === resolved &&
        selected.documents[1].evidence.url === detail,
      'explicit selection records the Word parent'
    );
    const drafted = await request(page, control, 'draft');
    assert(
      drafted.draft?.sourceEvidence.additional?.[0]?.document.url === detail,
      'selected source survives draft'
    );
    const prompt = JSON.parse(publication.state.modelCalls.at(-1).prompt);
    assert(
      prompt.linkedInstructions.text.includes(DOCX_INSTRUCTIONS) &&
        prompt.additionalInstructions[0].text.includes('Friday'),
      'only the reviewed document contents reach the model'
    );
    assert(
      publication.state.modelCalls.length === initialCalls + 1,
      'one requested draft calls the fixture model'
    );
    const evidence = control
      .locator('[data-assignment-source-evidence]')
      .nth(1);
    await evidence.waitFor();
    await capture('draft', evidence);
    console.log(
      '[assignment-word-links] explicit selection preserved both documents'
    );
  } finally {
    assert(
      sourceReads.slice(initialReads).every(({ closed }) => closed),
      'all instruction browsers close'
    );
    assert(
      fixture.submits === 0 && publication.state.issues.length === 0,
      'private review has no external effects'
    );
    await closeFormReview(page, until, 'Word instruction review closes');
  }
};

const verifyPendingPlan = async (page, { sessionId, id }) => {
  const response = await page.request.post(
    new URL('/api/forms/sessions/apply', page.url()).href,
    {
      headers: { accept: LINO_TEXT, 'content-type': LINO_TEXT },
      data: Buffer.from(
        encodeWire({ id: sessionId, planId: id, fields: [] }, LINO_TEXT)
      ),
    }
  );
  const { code } = await decoded(response);
  assert(
    code === 'form-selection',
    `the existing plan reaches selection validation after assignment drafting (${response.status()} ${code})`
  );
};

const verifyActiveReviewSource = async ({
  page,
  control,
  target,
  owner,
  publication,
  fixture,
  until,
}) => {
  const instructions = owner.page.locator('form p').first();
  const original = await instructions.textContent();
  const change = (text) =>
    instructions.evaluate((node, value) => {
      node.textContent = value;
    }, text);
  await change(
    'New test assignment: document the current warehouse stock check.'
  );
  await target.fill('fixture-owner/reviewed-task');
  const preview = await request(page, control, 'draft');
  assert(
    owner.navigation.length === 1,
    'draft read leaves the owner on the same page'
  );
  if (process.env.ASSIGNMENT_ACTIVE_REVIEW_BEFORE === '1') {
    assert(
      preview.ok && publication.state.modelCalls.length === 1,
      'parent drafts the stale instructions'
    );
    await layouts(
      page,
      'active-review-before',
      control.locator('[data-assignment-draft]')
    );
    assert(
      !publication.state.calls.includes('create') && fixture.submits === 0,
      'parent probe does not publish or submit'
    );
    await closeFormReview(
      page,
      until,
      'parent assignment source review closed'
    );
    console.log(
      '[assignment-active-review-parent]',
      JSON.stringify({ state: preview.state, models: 1, navigations: 1 })
    );
    return false;
  }
  assert(
    preview.code === 'assignment-review-changed',
    'changed live instructions block stale drafting'
  );
  assert(
    publication.state.modelCalls.length === 0 &&
      publication.state.calls.length === 0,
    'stale refusal does no model or GitHub work'
  );
  await layouts(
    page,
    'active-review-after',
    control.locator(
      '[data-assignment-publish-error="assignment-review-changed"]'
    )
  );
  await change(original);
  console.log(
    '[assignment-active-review]',
    JSON.stringify({
      code: preview.code,
      models: 0,
      githubCalls: 0,
      navigations: 1,
    })
  );
  return true;
};

const verifySourceDraft = (preview, publication, sourceUrl) => {
  assert(
    preview.draft.sourceEvidence.requestedUrl === sourceUrl &&
      preview.draft.sourceEvidence.url.endsWith('/instructions'),
    'review exposes original and resolved source evidence'
  );
  const prompt = publication.state.modelCalls.at(-1).prompt;
  assert(
    prompt.includes(instructionText) &&
      !/Private|Invisible|Hidden/u.test(prompt),
    'visible instructions reach the model without hidden or editable values'
  );
  assert(
    preview.draft.body.includes('three pages') &&
      preview.draft.body.includes('## Deliverable and stack') &&
      preview.draft.body.includes('## Stack'),
    'written instructions and both required sections remain reviewable'
  );
};

const verifyDraftReview = async ({
  page,
  control,
  target,
  language,
  publication,
  sourceUrl,
  reviewPlan,
}) => {
  await target.fill('invalid/');
  await control.locator('[data-action="draft-assignment"]').click();
  await control.locator('[data-assignment-publish-error]').waitFor();
  assert(
    (await target.inputValue()) === 'invalid/',
    'refusal preserves target'
  );
  assert(
    !publication.state.calls.includes('create'),
    'invalid preview has no writes'
  );
  await target.fill('fixture-owner/reviewed-task');
  assert(
    (await language.inputValue()) === '',
    'vacancy selection is the default'
  );
  await language.selectOption('python');
  if (process.env.ASSIGNMENT_LANGUAGE_SCREENSHOTS === '1') {
    await layouts(page, 'language-control', language);
  }
  await control
    .locator('[data-assignment-publish-input="source"]')
    .fill(sourceUrl);
  const vacancy = vacancyInput(control);
  await vacancy.fill(vacancyId);
  assert(
    await vacancy.evaluate((node) => node.validity.valid),
    'bare HH ID passes native validation'
  );
  if (process.env.ASSIGNMENT_VACANCY_SCREENSHOTS === '1') {
    await layouts(page, 'vacancy-input', vacancy);
  }
  const preview = await request(page, control, 'draft');
  await verifyPendingPlan(page, reviewPlan);
  await control.locator('[data-assignment-draft]').waitFor();
  verifySourceDraft(preview, publication, sourceUrl);
  const vacancyReview = control.locator(
    `[data-assignment-draft] a[href="${vacancyUrl}"]`
  );
  assert(
    preview.draft.vacancyEvidence.url === vacancyUrl &&
      (await vacancyReview.textContent()).includes('Python engineer'),
    'bare ID resolves to the canonical vacancy link in the review'
  );
  if (process.env.ASSIGNMENT_VACANCY_SCREENSHOTS === '1') {
    await layouts(page, 'vacancy-review', vacancyReview);
  }
  const languageReview = control.locator('[data-assignment-language="python"]');
  assert(
    preview.draft.languageOverride === 'python' &&
      (await languageReview.textContent()) === 'Selected by you: Python',
    'explicit template language is part of the review'
  );
  assert(
    preview.draft.visibility === 'private' &&
      preview.draft.body.includes('## Stack'),
    'public prose and visibility are reviewable'
  );
  assert(
    !publication.state.calls.includes('create'),
    'preview has no GitHub mutations'
  );
  await layouts(page, 'review', control.locator('[data-assignment-draft]'));
  if (process.env.ASSIGNMENT_LANGUAGE_SCREENSHOTS === '1') {
    await layouts(page, 'language-review', languageReview);
  }
  await language.selectOption('typescript');
  assert(
    (await control.locator('[data-action="publish-assignment"]').count()) === 0,
    'changing the language clears the publish review'
  );
  await request(page, page, 'restore');
  await control.locator('[data-assignment-draft]').waitFor();
  await vacancy.fill('123');
  assert(
    (await control.locator('[data-action="publish-assignment"]').count()) === 0,
    'changing the vacancy clears the publish review'
  );
  const savedPreview = await request(page, page, 'restore');
  assert(
    savedPreview.draft.id === preview.draft.id &&
      (await language.inputValue()) === 'python' &&
      (await vacancy.inputValue()) === vacancyUrl,
    'restoring a saved preview restores its language and canonical vacancy controls'
  );
  return preview.draft;
};

const verifyRecovery = async ({
  page,
  control,
  target,
  language,
  url,
  draft,
}) => {
  const unknown = await request(page, control, 'publish');
  assert(
    unknown.state === 'uncertain',
    'lost issue response remains uncertain'
  );
  await control.getByRole('alert').waitFor();
  assert(
    await language.isDisabled(),
    'attempted template language remains frozen'
  );
  assert(await target.isDisabled(), 'attempted target remains frozen');
  assert(
    await page
      .locator('[data-form-assignment-state="needs-repository"]')
      .count(),
    'uncertain publication keeps form held'
  );
  await layouts(page, 'uncertain', control.getByRole('alert'));
  await page.reload();
  await page.locator('[data-view-content="forms"]').waitFor();
  await openFormPlan(page, url, 'qa-profile:forms-fixture');
  const restored = await request(page, page, 'restore');
  assert(
    restored.attempted &&
      restored.draft.id === draft.id &&
      restored.draft.languageOverride === 'python' &&
      restored.draft.vacancyReceiptFingerprint ===
        draft.vacancyReceiptFingerprint &&
      (await vacancyInput(control).inputValue()) === vacancyUrl,
    'reload restores the same issued draft'
  );
  await control.locator('[data-assignment-draft]').waitFor();
  const recovered = await request(page, control, 'publish');
  assert(
    recovered.ok && recovered.state === 'verified',
    'same publication recovers through positive readback'
  );
  await control.locator('[data-assignment-published]').waitFor();
  return { recovered, restored };
};

export const verifyAssignmentPublicationUi = async ({
  page,
  fixture,
  store,
  until,
  owned,
  publication,
  sourceReads,
  vacancyReads,
}) => {
  if ((await readAnswerModel(store)).revision === null) {
    await seedAssignmentAnswers(store);
  }
  const url = `${fixture.url.replace('/application', '/assignment')}?publication=1`;
  const held = await openFormPlan(page, url, 'qa-profile:forms-fixture');
  assert(
    held.planning.proposed === 0,
    'publication starts with whole-form hold'
  );
  if (process.env.ASSIGNMENT_PUBLICATION_BEFORE === '1') {
    await layouts(page, 'before', page.locator('[data-form-assignment]'));
  }
  const control = page.locator(
    '[data-form-assignment] [data-assignment-publisher]'
  );
  // The wire response can arrive before the SPA commits the assignment panel.
  await control.waitFor();
  assert(
    (await control.count()) === 1,
    'server-backed assignment publisher exists'
  );
  const target = control.locator('[data-assignment-publish-input="target"]');
  const language = control.locator(
    '[data-assignment-publish-input="language"]'
  );
  if (process.env.ASSIGNMENT_VACANCY_BEFORE === '1') {
    const vacancy = vacancyInput(control);
    await vacancy.fill(vacancyId);
    assert(
      await vacancy.evaluate((node) => node.validity.typeMismatch),
      'published parent rejects a numeric ID at native validation'
    );
    await layouts(page, 'vacancy-before', vacancy);
    await closeFormReview(page, until, 'parent vacancy review closed');
    assert(
      vacancyReads.length === 0 && publication.state.calls.length === 0,
      'parent probe has no vacancy or GitHub reads'
    );
    return;
  }
  if (process.env.ASSIGNMENT_LANGUAGE_BEFORE === '1') {
    assert(
      (await language.count()) === 0,
      'parent has no template language choice'
    );
    await layouts(
      page,
      'language-before',
      control.locator('[data-assignment-publish-input="vacancy"]')
    );
    await closeFormReview(page, until, 'parent review closed');
    assert(
      publication.state.calls.length === 0,
      'parent probe has no GitHub calls'
    );
    return;
  }
  if (
    !(await verifyActiveReviewSource({
      page,
      control,
      target,
      owner: owned.at(-1),
      publication,
      fixture,
      until,
    }))
  ) {
    return;
  }
  const sourceUrl = fixture.url.replace('/application', '/source-redirect');
  const draft = await verifyDraftReview({
    page,
    control,
    target,
    language,
    publication,
    sourceUrl,
    reviewPlan: held.reviewPlan,
  });
  const { recovered, restored } = await verifyRecovery({
    page,
    control,
    target,
    language,
    url,
    draft,
  });
  assert(
    publication.state.calls.filter((call) => call === 'create').length === 1,
    'one repository creation'
  );
  assert(
    publication.state.calls.filter((call) => call === 'create-issue').length ===
      1,
    'one issue creation'
  );
  assert(publication.state.pipeline, 'actual fixture pipeline confirmed');
  assert(
    vacancyReads.length === 1 && vacancyReads[0] === vacancyUrl,
    'draft, restoration and publication share one acknowledged vacancy read'
  );
  assert(
    sourceReads.length === 1 && sourceReads.every((read) => read.closed),
    'restore and publication retain one owned source snapshot'
  );
  assert(
    (await control
      .locator('[data-assignment-publish-input="source"]')
      .inputValue()) === sourceUrl,
    'restored source input matches reviewed evidence'
  );
  await layouts(
    page,
    'verified',
    control.locator('[data-assignment-published]')
  );
  const planned = await planCurrent(page);
  assert(
    planned.fields.find((field) => field.name === 'task').answer.text ===
      'https://github.com/fixture-owner/reviewed-task',
    'specific result field gets published repository'
  );
  assert(fixture.submits === 0, 'publication never submits the employer form');
  await verifyAssignmentHandoff({ page, url, until, recovered, publication });
  console.log(
    '[assignment-publication]',
    JSON.stringify({
      draft: draft.id,
      state: recovered.state,
      repositories: 1,
      issues: 1,
      languageOverride: restored.draft.languageOverride,
      vacancy: vacancyReads[0],
      vacancyReads: vacancyReads.length,
      heldUntilReadback: true,
      submissions: 0,
    })
  );
};
