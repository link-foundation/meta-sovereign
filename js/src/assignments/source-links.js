import {
  assignmentFailure,
  assignmentSourceUrl,
  assignmentText,
} from './validation.js';

export const MAX_ADDITIONAL_ASSIGNMENT_SOURCES = 6;
export const MAX_ASSIGNMENT_INSTRUCTION_LINKS = 8;

export const assignmentSourceSelection = (sourceUrl, sourceLinks = []) => {
  const root = assignmentSourceUrl(sourceUrl);
  if (
    !Array.isArray(sourceLinks) ||
    sourceLinks.length > MAX_ADDITIONAL_ASSIGNMENT_SOURCES
  ) {
    throw assignmentFailure('input', 'Too many selected instruction links.');
  }
  const visited = new Set([root]);
  const links = sourceLinks.map((link) => {
    const from = assignmentSourceUrl(link?.from);
    const url = assignmentSourceUrl(link?.url);
    if (visited.has(url) || from === url) {
      throw assignmentFailure(
        'input',
        'Select each instruction document once.'
      );
    }
    visited.add(url);
    return { from, url };
  });
  return [{ url: root }, ...links];
};

export const assignmentInstructionLinks = (value) => {
  if (
    !Array.isArray(value) ||
    value.length > MAX_ASSIGNMENT_INSTRUCTION_LINKS
  ) {
    throw assignmentFailure(
      'source-unreadable',
      'Instruction links are incomplete.'
    );
  }
  const known = new Set();
  return value.map((link) => {
    const { label, url } = link ?? {};
    const target = assignmentSourceUrl(url);
    if (known.has(target)) {
      throw assignmentFailure(
        'source-unreadable',
        'Instruction links are ambiguous.'
      );
    }
    known.add(target);
    return {
      label: assignmentText(label, 500, 'instruction link label'),
      url: target,
    };
  });
};

const changed = () =>
  assignmentFailure(
    'source-changed',
    'The selected instruction links changed.'
  );

export const captureAssignmentSources = async (selection, read) => {
  const resolved = new Map();
  const visited = new Set();
  const documents = [];
  let length = 0;
  for (const { from, url } of selection) {
    if (
      visited.has(url) ||
      (from !== undefined &&
        !resolved.get(from)?.instructionLinks?.some((link) => link.url === url))
    ) {
      throw changed();
    }
    const receipt = await read(url);
    if (visited.has(receipt.source.url)) {
      throw changed();
    }
    length += receipt.source.text.length;
    if (length > 30000) {
      throw assignmentFailure(
        'source-unreadable',
        'The selected instruction text is too long.'
      );
    }
    visited.add(url);
    visited.add(receipt.source.url);
    resolved.set(receipt.source.url, receipt.source);
    documents.push({ from, ...receipt });
  }
  return documents;
};
