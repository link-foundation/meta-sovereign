import { assignmentSectionPatterns } from '../forms/assignment-recognition.js';
import { MAX_ASSIGNMENT_INSTRUCTION_LINKS } from './source-links.js';

const instructions = new RegExp(assignmentSectionPatterns.instructions, 'iu');
const definition =
  /^ {0,3}\[([^\][]+)\]:\s*(?:<([^<>\s]+)>|([^\s<>]+))(?:\s+.*)?$/u;
const referenceKey = (label) =>
  label.trim().replace(/\s+/gu, ' ').toLowerCase();

const markdownLines = (text) => {
  let fence;
  return text
    .replace(/<!--[^]*?(?:-->|$)/gu, '')
    .split(/\r?\n/u)
    .filter((line) => {
      const marker = /^ {0,3}(`{3,}|~{3,})/u.exec(line)?.[1];
      if (fence) {
        if (
          marker?.[0] === fence[0] &&
          marker.length >= fence.length &&
          line.trim() === marker
        ) {
          fence = undefined;
        }
        return false;
      }
      if (marker) {
        fence = marker;
        return false;
      }
      return !/^(?: {4}|\t)/u.test(line);
    });
};

/** Discover bounded literal links from a verified Markdown response. */
export const markdownAssignmentLinks = (text, base) => {
  const links = new Map();
  const definitions = new Map();
  const lines = markdownLines(text);
  for (const line of lines) {
    const match = definition.exec(line);
    if (match) {
      const key = referenceKey(match[1]);
      if (!definitions.has(key)) {
        definitions.set(key, match[2] ?? match[3]);
      }
    }
  }
  for (const line of lines) {
    if (definition.test(line)) {
      continue;
    }
    const visible = line.replace(/(`+)[^`]+\1(?!`)/gu, ' ');
    const inline =
      /(?<![!\\])\[([^\][\n]+)\](?:\(\s*(?:<([^<>\s]+)>|([^\s()<>]+))(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)|\[([^\][]*)\])?/gu;
    for (const [, label, angle, direct, reference] of visible.matchAll(
      inline
    )) {
      const target =
        angle ?? direct ?? definitions.get(referenceKey(reference || label));
      if (!target || !instructions.test(label) || !URL.canParse(target, base)) {
        continue;
      }
      const url = new URL(target, base);
      url.hash = '';
      if (
        ['http:', 'https:'].includes(url.protocol) &&
        !url.username &&
        !url.password &&
        url.href.length <= 4000 &&
        url.href !== base
      ) {
        links.set(url.href, { label: label.slice(0, 500), url: url.href });
      }
      if (links.size > MAX_ASSIGNMENT_INSTRUCTION_LINKS) {
        return { linksComplete: false };
      }
    }
  }
  return { instructionLinks: [...links.values()] };
};
