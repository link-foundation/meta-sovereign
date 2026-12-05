import { modelFingerprint } from '../automation/answer-model-context.js';
import { resumeExportRequestId } from './resume-export-options.js';
import { storedTechnologyCatalog } from './technology-catalog.js';
import { verifiedTechnologyCv } from './technology-cv.js';
import { bilingualRefreshAfter } from './cv-watch-record.js';
import { observedResumeAbout, sanitizedResumeCv } from './resume-cv.js';
import { applicationKey, applicationFailure } from './application-options.js';
import { readApplicationJournal } from './application-journal.js';
import { storedResumeExport } from './resume-export-files.js';
import {
  technologyNormalizer,
  compareTechnologyLabels,
  technologyKey,
} from './cv-technology-names.js';
import { addAboutTechnologies } from './cv-technology-lists.js';
import { applicationResumeAliases } from './application-resume-aliases.js';
import { vacancyMentions } from './technology-analysis.js';
import { technologyMatcher } from './technology-mentions.js';

const relatedParenthesis = (text, offset) => {
  const opening = /^\s*\(/u.exec(text.slice(offset));
  if (!opening) {
    return null;
  }
  let depth = 1;
  for (let i = offset + opening[0].length; i < text.length; i++) {
    if (text[i] === '(') {
      depth++;
    } else if (text[i] === ')' && --depth === 0) {
      return i + 1;
    }
  }
  return text.length;
};

const reviewedAliases = (observed, spellings, language) => {
  const labels = new Map();
  for (const name of [...observed, ...spellings]) {
    const key = technologyKey(name);
    if (!labels.has(key)) {
      labels.set(key, name);
    }
  }
  const sorted = [...labels.values()].sort((a, b) =>
    compareTechnologyLabels(a, b, language)
  );
  return ` (${sorted.join(', ')})`;
};

const inlineAliasEdits = (about, groups, names, language) => {
  const edits = [];
  const mentioned = new Set();
  let protectedUntil = 0;
  for (const { candidates, start, end } of names.scan(about, 'about')) {
    const [canonical] = candidates;
    if (
      start < protectedUntil ||
      candidates.length !== 1 ||
      !groups.has(canonical)
    ) {
      continue;
    }
    mentioned.add(canonical);
    const closing = relatedParenthesis(about, end);
    protectedUntil = closing ?? end;
    const [term] =
      closing && closing - start <= 500
        ? names.expand(about.slice(start, closing))
        : [];
    if (!closing || (term?.canonical === canonical && term.observed?.length)) {
      edits.push({
        start: end,
        end: protectedUntil,
        text: reviewedAliases(
          term?.observed ?? [],
          groups.get(canonical),
          language
        ),
      });
      groups.delete(canonical);
    }
  }
  const text = edits
    .reverse()
    .reduce(
      (value, { start, end, text }) =>
        `${value.slice(0, start)}${text}${value.slice(end)}`,
      about
    );
  return { text, mentioned };
};

const aboutChange = (source, aliases, names) => {
  const { cv } = sanitizedResumeCv(source.cv);
  const { language } = cv;
  const about = observedResumeAbout(cv);
  if (about === undefined) {
    return null;
  }
  const groups = new Map();
  for (const { canonical, spelling } of aliases) {
    if (!names.isAlternate(names.normalize(spelling), canonical)) {
      throw applicationFailure('conflict');
    }
    let spellings = groups.get(canonical);
    if (!spellings) {
      spellings = [];
      groups.set(canonical, spellings);
    }
    spellings.push(spelling);
  }
  const { text: inline, mentioned } = inlineAliasEdits(
    about,
    groups,
    names,
    language
  );
  const missing = [...groups.keys()]
    .filter((canonical) => !mentioned.has(canonical))
    .map((canonical) =>
      names.label(names.normalize(canonical), aliases, language)
    );
  const after = missing.length
    ? addAboutTechnologies(inline, missing, language, compareTechnologyLabels)
    : inline;
  if (!after || after === about || after.length > 24000) {
    return null;
  }
  return {
    id: `${language}:about`,
    hash: source.identity.hash,
    language,
    field: 'about',
    before: about,
    after,
  };
};

/** Verify the application evidence against its original, immutable CV export. */
export const applicationAliasEvidence = async (
  { store, artifactRoot },
  input
) => {
  const key = applicationKey(input);
  const requestId = resumeExportRequestId(input.requestId);
  const row = await store.get(key.id);
  if (!row || row.requestId !== requestId) {
    throw applicationFailure('conflict');
  }
  const record = readApplicationJournal(row, key);
  const { resumeAliases } = record;
  if (
    record.options.testMode ||
    !record.vacancy ||
    resumeAliases?.state !== 'review'
  ) {
    return null;
  }
  const { resume, catalogRevision, aliases } = resumeAliases;
  const catalog = await storedTechnologyCatalog(store);
  if (catalog.revision !== catalogRevision) {
    throw applicationFailure('conflict');
  }
  const source = await verifiedTechnologyCv({ store, artifactRoot }, resume);
  const current = applicationResumeAliases({
    catalog,
    cv: source.cv,
    mentions: vacancyMentions(
      technologyMatcher(catalog.entries),
      record.vacancy
    ),
  });
  if (
    JSON.stringify(current) !== JSON.stringify(aliases) ||
    JSON.stringify(source.identity) !== JSON.stringify(resume)
  ) {
    throw applicationFailure('conflict');
  }
  return { key, requestId, resume, catalog, aliases, source };
};

/** Derive an immutable local About change from the exact application receipt. */
export const applicationAliasReview = async (
  { store, artifactRoot },
  input
) => {
  const evidence = await applicationAliasEvidence(
    { store, artifactRoot },
    input
  );
  if (!evidence) {
    return { review: null };
  }
  const { key, requestId, resume, catalog, aliases, source } = evidence;
  const latest = await storedResumeExport(store, key.browserSlot, resume.hash);
  if (
    latest?.exportId !== resume.exportId ||
    (await bilingualRefreshAfter(store, key.browserSlot, [source]))
  ) {
    throw applicationFailure('conflict');
  }
  const change = aboutChange(source, aliases, technologyNormalizer(catalog));
  if (!change) {
    return { review: null };
  }
  const review = {
    requestId,
    url: key.url,
    browserSlot: key.browserSlot,
    resume,
    catalogRevision: catalog.revision,
    change,
  };
  return { review: { ...review, fingerprint: await modelFingerprint(review) } };
};
