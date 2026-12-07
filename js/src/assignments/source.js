import { modelFingerprint } from '../automation/answer-model-context.js';
import {
  assignmentFailure,
  assignmentSourceUrl,
  assignmentText,
} from './validation.js';
import {
  assignmentInstructionLinks,
  assignmentSourceSelection,
  captureAssignmentSources,
} from './source-links.js';
import {
  ASSIGNMENT_RECOGNITION_LANGUAGES,
  assignmentImageFingerprint,
  assignmentImageMetadata,
  assignmentImagePreview,
  assignmentTranscriptions,
  DEFAULT_ASSIGNMENT_RECOGNITION_LANGUAGE,
  REVIEWABLE_IMAGE_SCOPE,
  REVIEWED_IMAGE_SCOPE,
} from './source-image.js';
import {
  assignmentPdfFingerprint,
  assignmentPdfPageFingerprint,
  assignmentPdfParts,
  assignmentPdfPreviews,
  assignmentPdfReview,
  assignmentPdfReviewFingerprint,
  REVIEWABLE_PDF_SCOPE,
  REVIEWED_PDF_SCOPE,
} from './source-pdf-parts.js';
export const PROVIDED_ASSIGNMENT_SCOPE = 'owner-provided-text';
export const PDF_ASSIGNMENT_SCOPE = 'pdf-text-layer';
export const DOCX_ASSIGNMENT_SCOPE = 'docx-body-text';
export const TEXT_ATTACHMENT_SCOPE = 'downloaded-document-text';
export const isLinkedAssignmentScope = (scope) =>
  scope === 'visible-document-text' ||
  scope === PDF_ASSIGNMENT_SCOPE ||
  scope === DOCX_ASSIGNMENT_SCOPE ||
  scope === TEXT_ATTACHMENT_SCOPE ||
  scope === REVIEWED_PDF_SCOPE ||
  scope === REVIEWED_IMAGE_SCOPE;
const validCapture = (value) =>
  typeof value === 'string' &&
  value.length <= 40 &&
  Number.isFinite(Date.parse(value));

export const additionalAssignmentSources = (source) =>
  (source?.additional ?? []).map(({ document }) => document);

export const assignmentOriginal = (assignment, source, vacancy) =>
  [
    assignment.description,
    source?.title,
    source?.text,
    ...additionalAssignmentSources(source).flatMap(({ title, text }) => [
      title,
      text,
    ]),
    vacancy.description,
  ]
    .filter(Boolean)
    .join('\n');

/** Validate injected/live reads equally; incomplete text never reaches a model. */
export const assignmentSourceReceipt = async (value, requestedUrl) => {
  if (
    !value ||
    value.complete !== true ||
    value.linksComplete === false ||
    value.blocked ||
    !isLinkedAssignmentScope(value.scope) ||
    value.requestedUrl !== assignmentSourceUrl(requestedUrl) ||
    !validCapture(value.capturedAt)
  ) {
    throw assignmentFailure(
      'source-unreadable',
      'The complete instruction text was not readable.'
    );
  }
  const source = {
    requestedUrl: assignmentSourceUrl(value.requestedUrl),
    url: assignmentSourceUrl(value.url),
    title: assignmentText(value.title, 500, 'instruction title', true),
    text: assignmentText(value.text, 30000, 'instruction text'),
    capturedAt: value.capturedAt,
    complete: true,
    scope: value.scope,
    ...(value.scope === REVIEWED_IMAGE_SCOPE && {
      image: assignmentImageMetadata(value.image),
    }),
    ...(value.scope === REVIEWED_PDF_SCOPE && {
      pdfReview: assignmentPdfReview(value.pdfReview),
    }),
  };
  const { text: _text, complete: _complete, ...evidence } = source;
  const content = [source.url, source.title, source.text];
  if (source.scope !== 'visible-document-text') {
    content.unshift(source.scope);
  }
  if (source.image) {
    content.push(source.image);
  }
  if (source.pdfReview) {
    content.push(source.pdfReview);
  }
  if (value.instructionLinks !== undefined) {
    source.instructionLinks = assignmentInstructionLinks(
      value.instructionLinks
    );
    content.push(source.instructionLinks);
  }
  return {
    source,
    evidence: {
      ...evidence,
      fingerprint: await modelFingerprint(content),
    },
  };
};

export const providedAssignmentText = (text) =>
  assignmentText(text, 30000, 'assignment instructions');

export const providedAssignmentFingerprint = (text) =>
  modelFingerprint([PROVIDED_ASSIGNMENT_SCOPE, providedAssignmentText(text)]);

const providedAssignmentSource = async (value, capturedAt) => {
  if (!validCapture(capturedAt)) {
    throw assignmentFailure(
      'source-changed',
      'The instruction capture time is invalid.'
    );
  }
  const text = providedAssignmentText(value);
  const provenance = { scope: PROVIDED_ASSIGNMENT_SCOPE, capturedAt };
  return {
    source: { ...provenance, text },
    evidence: {
      ...provenance,
      fingerprint: await providedAssignmentFingerprint(text),
    },
  };
};

const changedImage = () =>
  assignmentFailure(
    'source-changed',
    'The reviewed instruction image changed.'
  );

const resolveImage = async (value, url, transcriptions, preview) => {
  if (value.requestedUrl !== url || !validCapture(value.capturedAt)) {
    throw changedImage();
  }
  const image = assignmentImageMetadata(value.image);
  const source = {
    requestedUrl: url,
    url: assignmentSourceUrl(value.url),
    title: '',
    capturedAt: value.capturedAt,
    image,
  };
  const fingerprint = await assignmentImageFingerprint(source);
  if (preview) {
    return {
      source: { ...source, text: '' },
      evidence: { ...source, fingerprint, scope: REVIEWABLE_IMAGE_SCOPE },
      preview: await assignmentImagePreview(value.preview, image),
    };
  }
  const review = transcriptions.get(url);
  if (!review) {
    throw assignmentFailure(
      'image-review-required',
      'Inspect the instruction image and review its transcription before drafting.'
    );
  }
  if (review.fingerprint !== fingerprint) {
    throw changedImage();
  }
  if (review.pages) {
    throw changedImage();
  }
  transcriptions.delete(url);
  return assignmentSourceReceipt(
    {
      ...source,
      text: review.text,
      complete: true,
      scope: REVIEWED_IMAGE_SCOPE,
    },
    url
  );
};

const resolveMixedPdf = async (value, url, transcriptions, preview) => {
  if (value.requestedUrl !== url || !validCapture(value.capturedAt)) {
    throw changedImage();
  }
  const { pdfSha256, pdfPages } = value;
  const source = {
    requestedUrl: url,
    url: assignmentSourceUrl(value.url),
    title: '',
    capturedAt: value.capturedAt,
    instructionLinks: assignmentInstructionLinks(value.instructionLinks ?? []),
  };
  const parts = assignmentPdfParts(pdfPages, pdfSha256);
  const fingerprint = await assignmentPdfFingerprint(
    { ...source, pdfSha256 },
    parts,
    source.instructionLinks
  );
  if (preview) {
    const { instructionLinks: _instructionLinks, ...binding } = source;
    return {
      source: {
        ...source,
        text: parts
          .map(({ text }) => text)
          .filter(Boolean)
          .join('\n\n'),
      },
      evidence: {
        ...binding,
        fingerprint,
        pdfSha256,
        scope: REVIEWABLE_PDF_SCOPE,
      },
      pdfPages: await assignmentPdfPreviews(pdfPages, parts),
    };
  }
  const review = transcriptions.get(url);
  if (!review) {
    throw assignmentFailure(
      'image-review-required',
      'Review the transcriptions of all scanned PDF pages before drafting.'
    );
  }
  const scanned = parts.flatMap(({ image }, index) =>
    image ? [index + 1] : []
  );
  if (
    review.fingerprint !== fingerprint ||
    scanned.length !== review.pages?.length ||
    scanned.some((page, index) => page !== review.pages[index].page)
  ) {
    throw changedImage();
  }
  const textByPage = new Map(
    review.pages.map(({ page, text }) => [page, text])
  );
  const text = parts
    .map((part, index) => part.text ?? textByPage.get(index + 1))
    .join('\n\n');
  transcriptions.delete(url);
  return assignmentSourceReceipt(
    {
      ...source,
      text,
      pdfReview: {
        pdfSha256,
        fingerprint,
        reviewFingerprint: await assignmentPdfReviewFingerprint(review),
      },
      complete: true,
      scope: REVIEWED_PDF_SCOPE,
    },
    url
  );
};

const readAssignmentDocument =
  ({ readSource, signal }, { discover, preview, transcriptions }) =>
  async (url) => {
    signal.throwIfAborted();
    const read = await readSource(url, { signal, discover, preview });
    signal.throwIfAborted();
    if (read?.pdfPages) {
      return resolveMixedPdf(read, url, transcriptions, preview);
    }
    if (read?.image) {
      return resolveImage(read, url, transcriptions, preview);
    }
    if (transcriptions?.has(url)) {
      throw changedImage();
    }
    return assignmentSourceReceipt(read, url);
  };

const findRecognitionImage = async (documents, fingerprint) => {
  for (const { evidence, pdfPages, preview } of documents) {
    if (
      evidence.scope === REVIEWABLE_IMAGE_SCOPE &&
      evidence.fingerprint === fingerprint
    ) {
      return { evidence, preview };
    }
    for (const [index, part] of (pdfPages ?? []).entries()) {
      if (
        part.image &&
        fingerprint ===
          (await assignmentPdfPageFingerprint(evidence.fingerprint, index + 1))
      ) {
        return {
          evidence: { image: part.image, fingerprint },
          preview: part.preview,
        };
      }
    }
  }
};

export const inspectAssignmentSource = async (context, input) => {
  const { recognize, recognitionLanguage } = input;
  if (
    recognize !== undefined &&
    (typeof recognize !== 'string' || !/^[a-f\d]{64}$/u.test(recognize))
  ) {
    throw assignmentFailure('input', 'Use the inspected image fingerprint.');
  }
  if (
    recognitionLanguage !== undefined &&
    (recognize === undefined ||
      !ASSIGNMENT_RECOGNITION_LANGUAGES.includes(recognitionLanguage))
  ) {
    throw assignmentFailure(
      'input',
      'Select eng or rus for recognition of an inspected image.'
    );
  }
  const selection = assignmentSourceSelection(
    input.sourceUrl,
    input.sourceLinks
  );
  const documents = await captureAssignmentSources(
    selection,
    readAssignmentDocument(context, { discover: true, preview: true })
  );
  let suggestion;
  if (recognize !== undefined) {
    const image = await findRecognitionImage(documents, recognize);
    if (!image) {
      throw changedImage();
    }
    const language =
      recognitionLanguage ?? DEFAULT_ASSIGNMENT_RECOGNITION_LANGUAGE;
    const text = await context.recognizeImage(image, context.signal, language);
    context.signal.throwIfAborted();
    if (typeof text === 'string' && !text.trim()) {
      throw assignmentFailure(
        'image-recognition-empty',
        'No text was recognised. Enter the transcription yourself.'
      );
    }
    suggestion = {
      fingerprint: recognize,
      language,
      text: assignmentText(text, 30000, 'suggested transcription'),
    };
  }
  return {
    ok: true,
    state: 'source-inspected',
    documents: await Promise.all(
      documents.map(async ({ from, source, evidence, preview, pdfPages }) => ({
        ...(from === undefined ? {} : { from }),
        evidence,
        links: source.instructionLinks ?? [],
        ...(preview !== undefined && { preview }),
        ...(pdfPages && {
          pdfPages: await Promise.all(
            pdfPages.map(async (part, index) => {
              if (!part.image) {
                return part;
              }
              const fingerprint = await assignmentPdfPageFingerprint(
                evidence.fingerprint,
                index + 1
              );
              return {
                ...part,
                fingerprint,
                ...(suggestion?.fingerprint === fingerprint && { suggestion }),
              };
            })
          ),
        }),
        ...(suggestion && evidence.fingerprint === recognize && { suggestion }),
      }))
    ),
  };
};

const sourceWithLinks = ([root, ...additional]) => ({
  source: {
    ...root.source,
    additional: additional.map(({ from, source }) => ({
      from,
      document: source,
    })),
  },
  evidence: {
    ...root.evidence,
    additional: additional.map(({ from, evidence }) => ({
      from,
      document: evidence,
    })),
  },
});

export const resolveAssignmentSource = async (context, input) => {
  const transcriptions = assignmentTranscriptions(input.sourceTranscriptions);
  if (transcriptions.size && input.sourceUrl === undefined) {
    throw assignmentFailure(
      'input',
      'Select a linked instruction image first.'
    );
  }
  if (input.sourceLinks !== undefined && input.sourceUrl === undefined) {
    throw assignmentFailure('input', 'Select an instruction document first.');
  }
  if (input.sourceText !== undefined) {
    if (!input.standalone || input.sourceUrl !== undefined) {
      throw assignmentFailure(
        'input',
        'Use one standalone instruction source.'
      );
    }
    return providedAssignmentSource(input.sourceText, new Date().toISOString());
  }
  if (input.sourceUrl === undefined) {
    if (input.standalone) {
      throw assignmentFailure(
        'input',
        'Provide instructions or a readable document URL.'
      );
    }
    return null;
  }
  const selection = assignmentSourceSelection(
    input.sourceUrl,
    input.sourceLinks
  );
  if (
    [...transcriptions.keys()].some(
      (url) => !selection.some((entry) => entry.url === url)
    )
  ) {
    throw changedImage();
  }
  const read = readAssignmentDocument(context, {
    discover: selection.length > 1,
    transcriptions,
  });
  return selection.length === 1
    ? read(selection[0].url)
    : sourceWithLinks(await captureAssignmentSources(selection, read));
};

const savedLinkEvidence = async (source, saved) => {
  const documents = source?.additional;
  if (
    !Array.isArray(documents) ||
    documents.length === 0 ||
    !Array.isArray(saved?.additional)
  ) {
    throw assignmentFailure(
      'source-changed',
      'The saved instruction links changed.'
    );
  }
  try {
    const selection = assignmentSourceSelection(
      source.requestedUrl,
      documents.map(({ from, document }) => ({
        from,
        url: document?.requestedUrl,
      }))
    );
    const captures = new Map(
      [source, ...additionalAssignmentSources(source)].map((document) => [
        document.requestedUrl,
        document,
      ])
    );
    return sourceWithLinks(
      await captureAssignmentSources(selection, (url) =>
        assignmentSourceReceipt(captures.get(url), url)
      )
    );
  } catch {
    throw assignmentFailure(
      'source-changed',
      'The saved instruction links changed.'
    );
  }
};

const savedEvidenceFields = [
  'fingerprint',
  'requestedUrl',
  'url',
  'title',
  'capturedAt',
  'scope',
];

export const checkSavedAssignmentSource = async (record) => {
  if (!record.source && !record.draft.sourceEvidence) {
    return;
  }
  const saved = record.draft.sourceEvidence;
  const { evidence } =
    record.source?.additional !== undefined || saved?.additional !== undefined
      ? await savedLinkEvidence(record.source, saved)
      : record.source?.scope === PROVIDED_ASSIGNMENT_SCOPE
        ? await providedAssignmentSource(
            record.source.text,
            record.source.capturedAt
          )
        : await assignmentSourceReceipt(record.source, saved?.requestedUrl);
  if (
    !saved ||
    savedEvidenceFields.some((field) => evidence[field] !== saved[field]) ||
    JSON.stringify(evidence.image) !== JSON.stringify(saved.image) ||
    JSON.stringify(evidence.pdfReview) !== JSON.stringify(saved.pdfReview) ||
    JSON.stringify(evidence.additional) !== JSON.stringify(saved.additional)
  ) {
    throw assignmentFailure(
      'source-changed',
      'The saved instruction evidence changed. Review a new draft.'
    );
  }
};
