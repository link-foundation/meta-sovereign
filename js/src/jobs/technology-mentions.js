import {
  technologyCatalogEntries,
  technologyFailure,
} from './technology-catalog.js';

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
const word = (text) => /[\p{L}\p{N}_+#]/u.test(text);
const headings = [
  [
    'required',
    /^(?:requirements?|required|qualifications|must[ -]have|what you (?:bring|need)|(?:основные )?требования|обязательно|ожидаем|необходимо)(?=$|[\s:：—-])/iu,
  ],
  [
    'preferred',
    /^(?:preferred|nice[ -]to[ -]have|bonus|desirable|будет плюсом|желательно|преимуществом)(?=$|[\s:：—-])/iu,
  ],
  [
    'unspecified',
    /^(?:responsibilities|benefits|(?:what )?we offer|duties|about us|обязанности|условия|мы предлагаем|задачи|о компании)(?=$|[\s:：—-])/iu,
  ],
];
const unbullet = (line) =>
  line.replace(/^\s*(?:[-–*•]\s*|\d+[.)]\s+)?/u, '').trim();
const requirementHeading = (plain) => {
  for (const [section, pattern] of headings) {
    const [heading] = pattern.exec(plain) ?? [];
    if (heading) {
      return { section, rest: plain.slice(heading.length).trim() };
    }
  }
  return null;
};
const inlineRequirement = (line, section) =>
  /(?:^|[^\p{L}\p{N}_])(?:nice[ -]to[ -]have|preferred|bonus|would be a plus|будет плюсом|желательно)(?=$|[^\p{L}\p{N}_])/iu.test(
    line
  )
    ? 'preferred'
    : section;
const explicitHeading = (plain) => {
  const heading = requirementHeading(plain);
  return heading && (!heading.rest || /^[:：—]/u.test(heading.rest))
    ? heading
    : null;
};
const headingText = (heading, plain) =>
  heading ? heading.rest.replace(/^[:：—]\s*/u, '') : plain;

const requirementClauses = (line, section, inferLeadingHeading = false) => {
  const clauses = [];
  let end = 0;
  for (const part of line.split(/((?<=[.!?;])\s+(?=\S))/u)) {
    end += part.length;
    if (!part.trim()) {
      continue;
    }
    const plain = unbullet(part);
    const heading =
      (inferLeadingHeading && clauses.length === 0
        ? requirementHeading(plain)
        : explicitHeading(plain)) ?? null;
    section = heading?.section ?? section;
    const text = headingText(heading, plain);
    clauses.push({
      end,
      text,
      heading,
      requirement: inlineRequirement(text, section),
    });
  }
  return { clauses, section };
};

const legacyRequiredLines = (description) => {
  let section = 'unspecified';
  const required = [];
  for (const line of description.split('\n')) {
    const source = unbullet(line);
    const heading = explicitHeading(source);
    section = heading?.section ?? section;
    const plain = headingText(heading, source);
    if (plain && inlineRequirement(plain, section) === 'required') {
      required.push(plain);
    }
  }
  return required;
};

/** Classify employer text after explicit headings and keep its original spelling. */
export const vacancyRequiredLines = (description, version = 2) => {
  if (version === 1) {
    return legacyRequiredLines(description);
  }
  let section = 'unspecified';
  const required = [];
  for (const line of description.split('\n')) {
    const classified = requirementClauses(line, section);
    section = classified.section;
    const { clauses } = classified;
    const requiredClauses = clauses.filter(
      ({ text, requirement }) => text && requirement === 'required'
    );
    if (!requiredClauses.length) {
      continue;
    }
    if (
      requiredClauses.length === clauses.length &&
      clauses.slice(1).every(({ heading }) => !heading)
    ) {
      required.push(headingText(clauses[0].heading, unbullet(line)));
    } else {
      required.push(...requiredClauses.map(({ text }) => text));
    }
  }
  return required;
};
const ordinaryBasic = (spelling, following) =>
  spelling === 'Basic' &&
  /^\s+(?:knowledge|understanding|skills?|concepts?|principles?|requirements?|experience)\b/iu.test(
    following
  );
const eligibleMention = (line, start, end, spelling) => {
  const following = line.slice(end);
  return (
    !word(line.charAt(start - 1)) &&
    !word(line.charAt(end)) &&
    // An unlisted numbered version is not evidence for its parent product.
    !/^\s+v?\d(?:[.\d]|\b)/iu.test(following) &&
    !ordinaryBasic(spelling, following)
  );
};
const requirementAt = (clauses = []) => {
  const iterator = clauses.values();
  let clause = iterator.next().value;
  return (start) => {
    while (clause && start >= clause.end) {
      clause = iterator.next().value;
    }
    return clause?.requirement ?? 'unspecified';
  };
};

/** Longest whole names consume their span; alias collisions remain explicit. */
export const technologyMatcher = (input) => {
  const entries = technologyCatalogEntries(input);
  const names = new Map();
  for (const row of entries) {
    for (const name of new Set([row.canonical, ...row.aliases])) {
      const key = name.toLowerCase();
      const group = names.get(key) ?? [];
      group.push({
        name,
        canonical: row.canonical,
        caseSensitive: row.caseSensitive,
      });
      names.set(key, group);
    }
  }
  const pattern = [...names.keys()]
    .sort((a, b) => b.length - a.length)
    .map(escape)
    .join('|');
  const scan = (text, field, classify = false) => {
    if (!pattern) {
      return [];
    }
    const regex = new RegExp(pattern, 'giu');
    const result = [];
    let section = 'unspecified';
    let offset = 0;
    for (const line of text.split('\n')) {
      const classified = classify
        ? requirementClauses(line, section, true)
        : null;
      section = classified?.section ?? section;
      const getRequirement = requirementAt(classified?.clauses);
      for (const match of line.matchAll(regex)) {
        const start = match.index;
        const end = start + match[0].length;
        if (!eligibleMention(line, start, end, match[0])) {
          continue;
        }
        const candidates = [
          ...new Set(
            names
              .get(match[0].toLowerCase())
              .filter((row) => !row.caseSensitive || row.name === match[0])
              .map((row) => row.canonical)
          ),
        ].sort();
        if (!candidates.length) {
          continue;
        }
        result.push({
          field,
          start: offset + start,
          end: offset + end,
          spelling: match[0],
          candidates,
          requirement: getRequirement(start),
          context: line.slice(
            Math.max(0, start - 80),
            Math.min(line.length, end + 80)
          ),
        });
        if (result.length > 2000) {
          throw technologyFailure('limit');
        }
      }
      offset += line.length + 1;
    }
    return result;
  };
  return scan;
};

/** A suggestion only: one changed letter in a sufficiently long whole brand. */
export const similarTechnologyNames = (unknown, entries) => {
  const a = unknown.toLowerCase();
  if (a.length < 5) {
    return [];
  }
  return entries
    .filter(({ canonical }) => {
      const b = canonical.toLowerCase();
      if (Math.abs(a.length - b.length) > 1 || a === b) {
        return false;
      }
      let left = 0;
      while (a[left] === b[left] && left < Math.min(a.length, b.length)) {
        left++;
      }
      return a.length === b.length
        ? a.slice(left + 1) === b.slice(left + 1)
        : a.length > b.length
          ? a.slice(left + 1) === b.slice(left)
          : a.slice(left) === b.slice(left + 1);
    })
    .map((row) => row.canonical)
    .slice(0, 8);
};
