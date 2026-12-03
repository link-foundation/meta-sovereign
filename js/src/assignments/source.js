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
export const PROVIDED_ASSIGNMENT_SCOPE = 'owner-provided-text';
export const PDF_ASSIGNMENT_SCOPE = 'pdf-text-layer';
export const DOCX_ASSIGNMENT_SCOPE = 'docx-body-text';
export const TEXT_ATTACHMENT_SCOPE = 'downloaded-document-text';
export const isLinkedAssignmentScope = (scope) =>
  scope === 'visible-document-text' ||
  scope === PDF_ASSIGNMENT_SCOPE ||
  scope === DOCX_ASSIGNMENT_SCOPE ||
  scope === TEXT_ATTACHMENT_SCOPE;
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
  };
  const { text: _text, complete: _complete, ...evidence } = source;
  const content = [source.url, source.title, source.text];
  if (source.scope !== 'visible-document-text') {
    content.unshift(source.scope);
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

const readAssignmentDocument =
  ({ readSource, signal }, discover) =>
  async (url) => {
    signal.throwIfAborted();
    const read = await readSource(url, { signal, discover });
    signal.throwIfAborted();
    return assignmentSourceReceipt(read, url);
  };

export const inspectAssignmentSource = async (context, input) => {
  const selection = assignmentSourceSelection(
    input.sourceUrl,
    input.sourceLinks
  );
  const documents = await captureAssignmentSources(
    selection,
    readAssignmentDocument(context, true)
  );
  return {
    ok: true,
    state: 'source-inspected',
    documents: documents.map(({ from, source, evidence }) => ({
      ...(from === undefined ? {} : { from }),
      evidence,
      links: source.instructionLinks ?? [],
    })),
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
  if (selection.length === 1) {
    return readAssignmentDocument(context, false)(selection[0].url);
  }
  return sourceWithLinks(
    await captureAssignmentSources(
      selection,
      readAssignmentDocument(context, true)
    )
  );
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
    evidence.fingerprint !== saved.fingerprint ||
    evidence.requestedUrl !== saved.requestedUrl ||
    evidence.url !== saved.url ||
    evidence.title !== saved.title ||
    evidence.capturedAt !== saved.capturedAt ||
    evidence.scope !== saved.scope ||
    JSON.stringify(evidence.additional) !== JSON.stringify(saved.additional)
  ) {
    throw assignmentFailure(
      'source-changed',
      'The saved instruction evidence changed. Review a new draft.'
    );
  }
};
