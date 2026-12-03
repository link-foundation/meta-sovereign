import { resumeExportId } from './resume-export-result.js';
import { technologyName } from './technology-catalog.js';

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
const matchesComparisonPolicy = (actual, expected) =>
  (actual === undefined || typeof actual === 'boolean') &&
  (expected === undefined ||
    (typeof expected === 'boolean' && actual === expected));

export const validApplicationResumeComparison = (receipt, input) => {
  const { compareResume, resumeComparison: comparison, vacancy, url } = receipt;
  if (!matchesComparisonPolicy(compareResume, input.compareResume)) {
    return false;
  }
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
