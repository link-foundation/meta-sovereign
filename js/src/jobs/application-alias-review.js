import { modelFingerprint } from '../automation/answer-model-context.js';
import { resumeExportRequestId } from './resume-export-options.js';
import { storedTechnologyCatalog } from './technology-catalog.js';
import { verifiedTechnologyCv } from './technology-cv.js';
import { bilingualRefreshAfter } from './cv-watch-record.js';
import { sanitizedResumeCv } from './resume-cv.js';
import { applicationKey, applicationFailure } from './application-options.js';
import { readApplicationJournal } from './application-journal.js';
import { storedResumeExport } from './resume-export-files.js';
import { technologyNormalizer } from './cv-technology-names.js';
import { applicationResumeAliases } from './application-resume-aliases.js';
import { vacancyMentions } from './technology-analysis.js';
import { technologyMatcher } from './technology-mentions.js';

const aboutChange = (source, aliases, names) => {
  const { about, language } = sanitizedResumeCv(source.cv).cv;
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
  const insertions = [];
  for (const { candidates, end } of names.scan(about, 'about')) {
    const [canonical] = candidates;
    if (
      candidates.length === 1 &&
      groups.has(canonical) &&
      !/^\s*\(/u.test(about.slice(end))
    ) {
      insertions.push({ end, spellings: groups.get(canonical) });
      groups.delete(canonical);
    }
  }
  const after = insertions
    .sort((left, right) => right.end - left.end)
    .reduce(
      (text, { end, spellings }) =>
        `${text.slice(0, end)} (${spellings.join(', ')})${text.slice(end)}`,
      about
    );
  if (after === about || after.length > 24000) {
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

/** Derive an immutable local change from the exact application receipt and export. */
export const applicationAliasReview = async (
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
    return { review: null };
  }
  const { resume, catalogRevision, aliases } = resumeAliases;
  const catalog = await storedTechnologyCatalog(store);
  const latest = await storedResumeExport(store, key.browserSlot, resume.hash);
  if (
    catalog.revision !== catalogRevision ||
    latest?.exportId !== resume.exportId
  ) {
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
    JSON.stringify(source.identity) !== JSON.stringify(resume) ||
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
    catalogRevision,
    change,
  };
  return { review: { ...review, fingerprint: await modelFingerprint(review) } };
};
