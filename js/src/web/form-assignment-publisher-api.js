import {
  assignmentTarget,
  assignmentText,
  assignmentVacancyReference,
  assignmentSourceUrl,
} from '../assignments/validation.js';
import { assignmentRepositoryConfirmed } from '../forms/assignment-repository.js';
import { assignmentFormUrl } from '../forms/assignment-recognition.js';
import {
  ASSIGNMENT_LANGUAGES,
  assignmentLanguageOverride,
} from '../assignments/templates.js';
import {
  PROVIDED_ASSIGNMENT_SCOPE,
  assignmentSourceReceipt,
  isLinkedAssignmentScope,
  providedAssignmentFingerprint,
} from '../assignments/source.js';
import { standaloneAssignmentId } from '../assignments/standalone.js';
import {
  assignmentPdfFingerprint,
  assignmentPdfPageFingerprint,
  assignmentPdfParts,
  assignmentPdfPreviews,
  assignmentPdfReview,
  assignmentPdfReviewFingerprint,
  REVIEWABLE_PDF_SCOPE,
  REVIEWED_PDF_SCOPE,
} from '../assignments/source-pdf-parts.js';
import { checkAssignmentVacancyEvidence } from '../assignments/vacancy-evidence.js';
import {
  assignmentInstructionLinks,
  assignmentSourceSelection,
} from '../assignments/source-links.js';
import {
  assignmentImageFingerprint,
  assignmentImageMetadata,
  assignmentImagePreview,
  assignmentTranscriptions,
  DEFAULT_ASSIGNMENT_RECOGNITION_LANGUAGE,
  REVIEWABLE_IMAGE_SCOPE,
  REVIEWED_IMAGE_SCOPE,
} from '../assignments/source-image.js';

const unconfirmed = () =>
  Object.assign(new Error('The assignment result was not confirmed.'), {
    code: 'assignment-unconfirmed',
  });
const draftRefusals = new Map([
  ['assignment-review-changed', 'assignment.review-changed'],
  ['assignment-source-unreadable', 'assignment.instructions-unreadable'],
  ['assignment-source-unavailable', 'assignment.instructions-unavailable'],
  ['assignment-source-timeout', 'assignment.instructions-timeout'],
  ['assignment-source-changed', 'assignment.instructions-links-changed'],
  [
    'assignment-image-review-required',
    'assignment.instructions-image-review-required',
  ],
  [
    'assignment-image-recognition-unavailable',
    'assignment.instructions-recognition-unavailable',
  ],
  [
    'assignment-image-recognition-too-large',
    'assignment.instructions-recognition-too-large',
  ],
  [
    'assignment-image-recognition-empty',
    'assignment.instructions-recognition-empty',
  ],
]);
export const assignmentDraftRefusalKey = (code) => draftRefusals.get(code);
const uuid = (value) =>
  typeof value === 'string' &&
  /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/u.test(value);
const publicText = (value, limit) =>
  typeof value === 'string' && Boolean(value.trim()) && value.length <= limit;
const validSourceBinding = (evidence) =>
  typeof evidence?.capturedAt === 'string' &&
  evidence.capturedAt.length <= 40 &&
  Number.isFinite(Date.parse(evidence.capturedAt)) &&
  typeof evidence.fingerprint === 'string' &&
  /^[a-f\d]{64}$/u.test(evidence.fingerprint);
const validLinkedBinding = (evidence, url) =>
  validSourceBinding(evidence) &&
  evidence.requestedUrl === url &&
  evidence.url === assignmentSourceUrl(evidence.url) &&
  typeof evidence.title === 'string' &&
  evidence.title.length <= 500;
const validLinkedSource = (evidence, url) => {
  if (
    !validLinkedBinding(evidence, url) ||
    !isLinkedAssignmentScope(evidence.scope)
  ) {
    return false;
  }
  if (evidence.scope === REVIEWED_IMAGE_SCOPE) {
    assignmentImageMetadata(evidence.image);
  }
  if (evidence.scope === REVIEWED_PDF_SCOPE) {
    assignmentPdfReview(evidence.pdfReview);
  }
  return true;
};

const validAdditionalSources = (additional = [], selection) =>
  Array.isArray(additional) &&
  additional.length === selection.length &&
  additional.every(
    ({ from, document }, index) =>
      from === selection[index].from &&
      validLinkedSource(document, selection[index].url)
  );

const draftSourceLinks = (source) =>
  source?.additional?.map(({ from, document }) => ({
    from,
    url: document.requestedUrl,
  }));

const validReviewedImages = async (evidence, sourceTranscriptions) => {
  const reviews = assignmentTranscriptions(sourceTranscriptions);
  const documents = [
    evidence,
    ...(evidence.additional ?? []).map(({ document }) => document),
  ];
  const reviewed = documents.filter(
    ({ scope }) =>
      scope === REVIEWED_IMAGE_SCOPE || scope === REVIEWED_PDF_SCOPE
  );
  if (reviews.size !== reviewed.length) {
    return false;
  }
  for (const document of reviewed) {
    const review = reviews.get(document.requestedUrl);
    if (document.scope === REVIEWED_PDF_SCOPE) {
      const { fingerprint, reviewFingerprint } = assignmentPdfReview(
        document.pdfReview
      );
      if (
        !review?.pages ||
        review.fingerprint !== fingerprint ||
        (await assignmentPdfReviewFingerprint(review)) !== reviewFingerprint
      ) {
        return false;
      }
      continue;
    }
    if (
      !review ||
      review.fingerprint !== (await assignmentImageFingerprint(document))
    ) {
      return false;
    }
    const confirmed = await assignmentSourceReceipt(
      { ...document, text: review.text, complete: true },
      document.requestedUrl
    );
    if (confirmed.evidence.fingerprint !== document.fingerprint) {
      return false;
    }
  }
  return true;
};

const validSource = async (
  evidence,
  { sourceUrl: url, sourceText: text, sourceLinks, sourceTranscriptions },
  restoring
) => {
  if (text !== undefined) {
    return (
      validSourceBinding(evidence) &&
      evidence.scope === PROVIDED_ASSIGNMENT_SCOPE &&
      evidence.url === undefined &&
      evidence.requestedUrl === undefined &&
      evidence.additional === undefined &&
      evidence.fingerprint === (await providedAssignmentFingerprint(text))
    );
  }
  if (url === undefined) {
    return evidence === undefined;
  }
  const [root, ...selection] = assignmentSourceSelection(url, sourceLinks);
  if (
    !validLinkedSource(evidence, root.url) ||
    !validAdditionalSources(evidence.additional, selection)
  ) {
    return false;
  }
  return (
    restoring || (await validReviewedImages(evidence, sourceTranscriptions))
  );
};
const validLanguage = (draft, requested) =>
  Object.hasOwn(ASSIGNMENT_LANGUAGES, draft.language) &&
  draft.languageOverride === requested &&
  (requested === undefined || requested === draft.language);
const validDraftIdentity = async (draft, input) => {
  if (input.standalone === true) {
    return (
      draft.formUrl === undefined &&
      Boolean(draft.sourceEvidence) &&
      uuid(draft.assignmentRevision) &&
      draft.assignmentId === (await standaloneAssignmentId(input.target))
    );
  }
  return (
    draft.formUrl === assignmentFormUrl(input.inspection.url) &&
    draft.assignmentRevision === input.revision
  );
};
const validDraft = async (draft, input, restoring) =>
  draft?.target === input.target &&
  (await validDraftIdentity(draft, input)) &&
  (await validSource(draft.sourceEvidence, input, restoring)) &&
  validLanguage(draft, input.languageOverride) &&
  draft.visibility === input.visibility &&
  publicText(draft.title, 200) &&
  publicText(draft.body, 24000) &&
  ['live', 'fallback'].includes(draft.catalogSource) &&
  ['create', 'merge', 'keep'].includes(draft.templateAction);
const confirmVacancy = async (draft, requested) => {
  try {
    await checkAssignmentVacancyEvidence(draft);
  } catch {
    throw unconfirmed();
  }
  if (
    requested !== undefined &&
    (draft.vacancyEvidence.source !== 'url' ||
      draft.vacancyEvidence.url !== assignmentVacancyReference(requested))
  ) {
    throw unconfirmed();
  }
};
const confirmedDraft = async (result, input, restoring = false) => {
  const draft = result?.draft;
  if (
    result?.ok !== true ||
    result.state !== 'draft' ||
    !/^assignment-draft:[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/u.test(
      draft?.id
    ) ||
    !(await validDraft(draft, input, restoring))
  ) {
    throw unconfirmed();
  }
  assignmentTarget(draft.template);
  assignmentTarget(draft.target);
  await confirmVacancy(draft, input.vacancyUrl);
  return result;
};
const requestDraft = async (report, action, input) => {
  const result = await report(`/api/forms/assignment/${action}`, input, {
    network: true,
  });
  if (result?.ok === false && assignmentDraftRefusalKey(result.code)) {
    throw Object.assign(unconfirmed(), { code: result.code });
  }
  return result;
};
export const draftFormAssignment = async (report, input) => {
  assignmentTarget(input.target);
  const request = {
    ...input,
    languageOverride: assignmentLanguageOverride(input.languageOverride),
  };
  return confirmedDraft(await requestDraft(report, 'draft', request), request);
};

const confirmedImageSuggestion = (suggestion, evidence, input) => {
  const { fingerprint, scope } = evidence;
  const expected =
    scope === REVIEWABLE_IMAGE_SCOPE && input.recognize === fingerprint;
  if (!expected && suggestion === undefined) {
    return undefined;
  }
  const language =
    input.recognitionLanguage ?? DEFAULT_ASSIGNMENT_RECOGNITION_LANGUAGE;
  if (
    !expected ||
    !suggestion ||
    suggestion.fingerprint !== fingerprint ||
    suggestion.language !== language ||
    !publicText(suggestion.text, 30000)
  ) {
    throw unconfirmed();
  }
  return {
    fingerprint,
    language,
    text: assignmentText(suggestion.text, 30000, 'suggested transcription'),
  };
};

const confirmedPdfPages = async (pdfPages, evidence, candidates, input) => {
  const parts = assignmentPdfParts(pdfPages, evidence.pdfSha256);
  if (
    evidence.fingerprint !==
    (await assignmentPdfFingerprint(evidence, parts, candidates))
  ) {
    throw unconfirmed();
  }
  const previews = await assignmentPdfPreviews(pdfPages, parts);
  return Promise.all(
    previews.map(async (part, index) => {
      if (!part.image) {
        if (
          pdfPages[index].suggestion !== undefined ||
          pdfPages[index].fingerprint !== undefined
        ) {
          throw unconfirmed();
        }
        return part;
      }
      const fingerprint = await assignmentPdfPageFingerprint(
        evidence.fingerprint,
        index + 1
      );
      if (pdfPages[index].fingerprint !== fingerprint) {
        throw unconfirmed();
      }
      const suggestion = confirmedImageSuggestion(
        pdfPages[index].suggestion,
        { scope: REVIEWABLE_IMAGE_SCOPE, fingerprint },
        input
      );
      return { ...part, fingerprint, ...(suggestion && { suggestion }) };
    })
  );
};

const confirmedSourceDocument = async (
  { evidence, from, links, preview, suggestion, pdfPages },
  expected,
  prior,
  input
) => {
  const image = evidence?.scope === REVIEWABLE_IMAGE_SCOPE;
  const mixedPdf = evidence?.scope === REVIEWABLE_PDF_SCOPE;
  if (
    from !== expected.from ||
    !validLinkedBinding(evidence, expected.url) ||
    (from !== undefined &&
      !prior.get(from)?.some((link) => link.url === expected.url)) ||
    prior.has(evidence.url) ||
    (!mixedPdf && pdfPages !== undefined) ||
    (!image && preview !== undefined)
  ) {
    throw unconfirmed();
  }
  const candidates = assignmentInstructionLinks(links);
  const recognized = confirmedImageSuggestion(suggestion, evidence, input);
  if (image) {
    if (
      candidates.length ||
      evidence.fingerprint !== (await assignmentImageFingerprint(evidence))
    ) {
      throw unconfirmed();
    }
    await assignmentImagePreview(preview, evidence.image);
  } else if (
    !mixedPdf &&
    (!validLinkedSource(evidence, expected.url) ||
      evidence.scope === REVIEWED_IMAGE_SCOPE ||
      evidence.scope === REVIEWED_PDF_SCOPE)
  ) {
    throw unconfirmed();
  }
  return {
    evidence,
    from,
    links: candidates,
    ...(image && { preview }),
    ...(mixedPdf && {
      pdfPages: await confirmedPdfPages(pdfPages, evidence, candidates, input),
    }),
    ...(recognized && { suggestion: recognized }),
  };
};

export const inspectFormAssignmentSource = async (report, input) => {
  const selection = assignmentSourceSelection(
    input.sourceUrl,
    input.sourceLinks
  );
  const result = await requestDraft(report, 'sources', input);
  if (
    result?.ok !== true ||
    result.state !== 'source-inspected' ||
    !Array.isArray(result.documents) ||
    result.documents.length !== selection.length
  ) {
    throw unconfirmed();
  }
  const prior = new Map();
  const documents = [];
  for (const [index, raw] of result.documents.entries()) {
    const document = await confirmedSourceDocument(
      raw,
      selection[index],
      prior,
      input
    );
    prior.set(document.evidence.url, document.links);
    documents.push(document);
  }
  if (
    input.recognize !== undefined &&
    !documents.some(
      ({ suggestion, pdfPages }) =>
        suggestion !== undefined ||
        pdfPages?.some((part) => part.suggestion !== undefined)
    )
  ) {
    throw unconfirmed();
  }
  return { ...result, documents };
};

export const restoreFormAssignment = async (report, input) => {
  const result = await requestDraft(report, 'restore', input);
  if (typeof result?.attempted !== 'boolean') {
    throw unconfirmed();
  }
  const target = result.draft?.target;
  if (
    input.standalone === true &&
    assignmentTarget(target).toLowerCase() !==
      assignmentTarget(input.target).toLowerCase()
  ) {
    throw unconfirmed();
  }
  return confirmedDraft(
    result,
    {
      ...input,
      target,
      visibility: result.draft?.visibility,
      sourceUrl: result.draft?.sourceEvidence?.requestedUrl,
      sourceText: result.sourceText,
      sourceLinks: draftSourceLinks(result.draft?.sourceEvidence),
      languageOverride: result.draft?.languageOverride,
    },
    true
  );
};
const validAssociation = (assignment, draft) =>
  assignment?.state === 'verified' &&
  assignment.id === draft.assignmentId &&
  assignment.formUrl === draft.formUrl &&
  uuid(assignment.revision) &&
  assignment.revision !== draft.assignmentRevision &&
  assignmentRepositoryConfirmed(assignment.repository, draft.target);
const validPublishedAssignment = (result, draft) =>
  draft.formUrl === undefined
    ? result.assignment === undefined
    : validAssociation(result.assignment, draft) &&
      result.assignment.repository.id === result.repository.id;
const validIssue = (issue, draft) =>
  Number.isSafeInteger(issue?.number) &&
  issue.number > 0 &&
  issue.url === `https://github.com/${draft.target}/issues/${issue.number}`;
export const publishFormAssignment = async (report, draft) => {
  const result = await report(
    '/api/forms/assignment/publish',
    { draftId: draft.id },
    { network: true }
  );
  if (result?.draftId !== draft.id) {
    throw unconfirmed();
  }
  if (
    result.ok === false &&
    result.state === 'uncertain' &&
    typeof result.code === 'string'
  ) {
    return result;
  }
  const issue = result?.issue;
  if (
    result?.ok !== true ||
    result.state !== 'verified' ||
    !assignmentRepositoryConfirmed(result.repository, draft.target) ||
    !validPublishedAssignment(result, draft) ||
    !validIssue(issue, draft)
  ) {
    throw unconfirmed();
  }
  return result;
};
