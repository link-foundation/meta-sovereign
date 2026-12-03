import { resumeExportId } from './resume-export-result.js';
import { technologyName } from './technology-catalog.js';
import { technologyKey } from './cv-technology-names.js';

export const applicationSearchResume = (options) =>
  options.applicationSearchUrl
    ? new URL(options.applicationSearchUrl).searchParams.get('resume')
    : null;

const digest = (value) =>
  typeof value === 'string' && /^[a-f0-9]{64}$/u.test(value);
const terms = (values) =>
  Array.isArray(values) &&
  values.length <= 256 &&
  new Set(values).size === values.length &&
  values.every((value) => technologyName(value) === value);
const identifiedExport = (resume, hash, browserSlot) =>
  resumeExportId(resume?.exportId) === resume.exportId &&
  resume.hash === hash &&
  resume.browserSlot === browserSlot &&
  digest(resume.sha256) &&
  ['en', 'ru'].includes(resume.language) &&
  typeof resume.title === 'string' &&
  resume.title.length > 0 &&
  resume.title.length <= 500 &&
  typeof resume.capturedAt === 'string' &&
  resume.capturedAt.length <= 40 &&
  Number.isFinite(Date.parse(resume.capturedAt));
const coveredTerms = ({
  mentioned,
  missing,
  requiredMissing,
  preferredMissing,
}) =>
  [mentioned, missing, requiredMissing, preferredMissing].every(terms) &&
  mentioned.every((term) => !missing.includes(term)) &&
  [...requiredMissing, ...preferredMissing].every((term) =>
    missing.includes(term)
  );
export const validApplicationResumeComparison = (receipt) => {
  const { compareResume, resumeComparison: comparison, vacancy, url } = receipt;
  if (comparison === undefined || comparison === null) {
    return true;
  }
  const hash = applicationSearchResume(receipt);
  if (
    compareResume !== true ||
    !hash ||
    vacancy?.url !== url ||
    comparison.hash !== hash
  ) {
    return false;
  }
  if (comparison.state === 'unavailable') {
    return Object.keys(comparison).length === 2;
  }
  return (
    comparison.state === 'compared' &&
    digest(comparison.catalogRevision) &&
    identifiedExport(comparison.resume, hash, receipt.browserSlot) &&
    coveredTerms(comparison)
  );
};

const validAliases = (aliases) => {
  if (!Array.isArray(aliases) || aliases.length > 256) {
    return false;
  }
  const keys = new Set();
  for (const { canonical, spelling } of aliases) {
    if (
      technologyName(canonical) !== canonical ||
      technologyName(spelling) !== spelling ||
      technologyKey(canonical) === technologyKey(spelling)
    ) {
      return false;
    }
    keys.add(JSON.stringify([canonical, technologyKey(spelling)]));
  }
  return keys.size === aliases.length;
};

const matchesComparison = (result, comparison) =>
  comparison?.state !== 'compared' ||
  (result.catalogRevision === comparison.catalogRevision &&
    JSON.stringify(result.resume) === JSON.stringify(comparison.resume) &&
    result.aliases.every(({ canonical }) =>
      comparison.mentioned.includes(canonical)
    ));

export const validApplicationResumeAliases = (receipt) => {
  const {
    updateResumeAliases,
    resumeAliases: result,
    vacancy,
    url,
    resumeComparison,
  } = receipt;
  if (result === undefined || result === null) {
    return true;
  }
  const hash = applicationSearchResume(receipt);
  if (
    updateResumeAliases !== true ||
    !hash ||
    vacancy?.url !== url ||
    result.hash !== hash
  ) {
    return false;
  }
  if (result.state === 'unavailable') {
    return Object.keys(result).length === 2;
  }
  return (
    digest(result.catalogRevision) &&
    identifiedExport(result.resume, hash, receipt.browserSlot) &&
    validAliases(result.aliases) &&
    result.state === (result.aliases.length ? 'review' : 'no-changes') &&
    matchesComparison(result, resumeComparison)
  );
};
