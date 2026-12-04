import { createHash } from 'node:crypto';
import { resumeHash } from './resume-list.js';
import { cvWatchUrl } from './cv-watch-browser.js';
import { resumePeriod } from './resume-dates.js';
import { jobsFailure } from './options.js';
import { confirmedCvIndustryIds } from './cv-watch-industries.js';
import { resolveResumeArea } from './areas.js';
import { observedResumeAbout } from './resume-cv.js';
import { traceCvWatch } from './cv-watch-trace.js';

const invalid = () => {
  throw jobsFailure(
    'cv-attempt',
    'The final native CV fields were not confirmed.'
  );
};
const text = (value, max) => {
  if (typeof value !== 'string' || value.length > max || value.includes('\0')) {
    invalid();
  }
  return value;
};
const normalize = (value) =>
  value
    .replace(/\r/gu, '')
    .replace(/[^\S\n]+/gu, ' ')
    .trim();
const website = (value) =>
  normalize(value)
    .replace(/^https?:\/\//iu, '')
    .replace(/\/$/u, '')
    .toLowerCase();
export const cvSaveAttempt = (raw) => {
  if (raw.kind === 'about') {
    const urlHash = cvWatchUrl(raw.url).pathname.match(
      /^\/resume\/(?:edit\/)?([a-zA-Z\d_-]+)(?:\/|$)/u
    )?.[1];
    if (raw.hash !== urlHash) {
      invalid();
    }
    return {
      kind: raw.kind,
      hash: resumeHash(raw.hash),
      about: text(raw.about, 24000),
    };
  }
  return workplaceAttempt(raw);
};

export const cvWorkplaceSaveResumes = (raw) => {
  const url = cvWatchUrl(raw.url);
  const recordId =
    url.pathname.match(/^\/profile\/edit\/experience\/(\d+)\/?$/u)?.[1] ?? null;
  if (
    raw.kind !== 'workplace' ||
    raw.recordId !== recordId ||
    (recordId === null &&
      !/^\/profile\/edit\/experience\/?$/u.test(url.pathname)) ||
    !Array.isArray(raw.resumes) ||
    !raw.resumes.length ||
    raw.resumes.length > 100
  ) {
    invalid();
  }
  const resumes = raw.resumes.map((row) => {
    if (typeof row.checked !== 'boolean') {
      invalid();
    }
    return { hash: resumeHash(row.hash), checked: row.checked };
  });
  if (new Set(resumes.map((row) => row.hash)).size !== resumes.length) {
    invalid();
  }
  return resumes;
};

const workplaceAttempt = (raw) => {
  const resumes = cvWorkplaceSaveResumes(raw);
  if (
    typeof raw.current !== 'boolean' ||
    typeof raw.metadataEditable !== 'boolean'
  ) {
    invalid();
  }
  const start = resumePeriod(`${text(raw.start, 100)} — present`).start;
  const end = raw.current
    ? null
    : resumePeriod(`${text(raw.end, 100)} — present`).start;
  // Year-only precision cannot confirm the native month picker.
  if (
    !/^\d{4}-\d{2}$/u.test(start ?? '') ||
    (!raw.current && !/^\d{4}-\d{2}$/u.test(end ?? ''))
  ) {
    invalid();
  }
  return {
    kind: raw.kind,
    recordId: raw.recordId,
    resumes,
    company: text(raw.company, 500),
    position: text(raw.position, 500),
    description: text(raw.description, 24000),
    start,
    end,
    current: raw.current,
    metadataEditable: raw.metadataEditable,
    locale: /^ru\b/iu.test(raw.locale ?? '') ? 'ru' : 'en',
    area: text(raw.area, 500),
    website: text(raw.website, 500),
    industryText:
      raw.industryText === null ? null : text(raw.industryText, 10000),
  };
};

const sameDates = (left, right) =>
  ['start', 'end', 'current'].every((field) => left[field] === right[field]);

const sameWorkplaceFields = (attempt, saved) =>
  Boolean(attempt.recordId) &&
  saved?.kind === 'workplace' &&
  saved.recordId === attempt.recordId &&
  saved.resumes.length === attempt.resumes.length &&
  ['company', 'position', 'description'].every(
    (field) => normalize(saved[field]) === normalize(attempt[field] ?? '')
  ) &&
  sameDates(saved, attempt) &&
  attempt.resumes.every(({ hash, checked }) =>
    saved.resumes.some((row) => row.hash === hash && row.checked === checked)
  );

export const sameCvWorkplace = (attempt, saved, areaEntries) =>
  attempt.metadataEditable === true &&
  saved?.metadataEditable === true &&
  attempt.industryText !== null &&
  saved.industryText !== null &&
  sameWorkplaceFields(attempt, saved) &&
  normalize(saved.industryText) === normalize(attempt.industryText ?? '') &&
  sameAreaNames(attempt.area, saved.area, areaEntries) &&
  website(saved.website) === website(attempt.website);

const sameJobFields = (attempt, job) =>
  job.company === attempt.company &&
  job.position === attempt.position &&
  sameDates(job, attempt) &&
  normalize(job.description) === normalize(attempt.description);

/** Complete exported metadata must match the exact native record. */
export const cvWorkplaceMatchesJob = (
  attempt,
  job,
  industryEntries,
  areaEntries
) => {
  if (
    !attempt.metadataEditable ||
    attempt.industryText === null ||
    !sameJobFields(attempt, job)
  ) {
    return false;
  }
  const ids = confirmedCvIndustryIds(attempt.industryText, industryEntries);
  return (
    sameArea(attempt, job, areaEntries) &&
    website(job.website) === website(attempt.website) &&
    ids !== null &&
    JSON.stringify(job.industries.map((row) => row.id).sort()) ===
      JSON.stringify(ids)
  );
};

const sameArea = (attempt, job, entries) => {
  if (job.areaId && entries) {
    try {
      return (
        resolveResumeArea(attempt.area, entries)?.id === job.areaId &&
        resolveResumeArea(job.area, entries)?.id === job.areaId
      );
    } catch {
      return false;
    }
  }
  return normalize(job.area) === normalize(attempt.area);
};

const sameAreaNames = (before, after, entries) => {
  if (!entries?.length) {
    return normalize(before) === normalize(after);
  }
  try {
    return (
      resolveResumeArea(before, entries)?.id ===
      resolveResumeArea(after, entries)?.id
    );
  } catch {
    return false;
  }
};

export const cvWorkplaceExportJobFingerprint = (job) =>
  createHash('sha256')
    .update(
      JSON.stringify([
        job.company,
        job.position,
        job.start,
        job.end,
        job.current,
        normalize(job.description),
        job.areaId ? [job.areaId] : normalize(job.area),
        website(job.website),
        job.industries.map((row) => row.id).sort(),
      ])
    )
    .digest('hex');

const missingExportBaseline = () =>
  jobsFailure(
    'cv-record',
    'The complete pre-Save CV exports were not confirmed.'
  );

export const confirmedCvWorkplaceExportBaseline = (baseline, resumes) => {
  if (
    !(baseline instanceof Map) ||
    baseline.size !== resumes.length ||
    resumes.some(({ hash }) => !Array.isArray(baseline.get(hash)))
  ) {
    throw missingExportBaseline();
  }
  return baseline;
};

/** Keep only one opaque fingerprint per prior job, with duplicates preserved. */
export const cvWorkplaceExportBaseline = (exports, resumes) => {
  if (!Array.isArray(exports) || exports.length !== resumes.length) {
    throw missingExportBaseline();
  }
  return confirmedCvWorkplaceExportBaseline(
    new Map(
      exports.map((row) => [
        row.hash,
        row.cv.jobs.map(cvWorkplaceExportJobFingerprint),
      ])
    ),
    resumes
  );
};

const hidesEmployerMetadata = (form) =>
  form?.metadataEditable === false &&
  form.industryText === null &&
  form.area === '' &&
  form.website === '';

const observedEmployerMetadata = (job) => {
  const url = normalize(job.website);
  const industries = job.industries.map(({ id }) => id).sort();
  if (
    !/^[1-9]\d{0,99}$/u.test(job.areaId ?? '') ||
    !url ||
    !industries.length ||
    industries.some((id) => !/^\d+\.\d+$/u.test(id))
  ) {
    return null;
  }
  return createHash('sha256')
    .update(JSON.stringify([job.areaId, url, industries]))
    .digest('hex');
};

/** Capture saved membership and the exported fingerprint of just this record. */
export const cvWorkplaceMembershipBaseline = (saved, exports) => {
  const jobs = cvWorkplaceExportBaseline(exports, saved.resumes);
  const hidden = hidesEmployerMetadata(saved);
  return {
    recordId: saved.recordId,
    ...(hidden && { employer: saved.company }),
    resumes: new Map(
      exports.map((row) => {
        const { checked } = saved.resumes.find(({ hash }) => hash === row.hash);
        const matches = checked
          ? row.cv.jobs.filter((job) =>
              hidden
                ? sameJobFields(saved, job)
                : cvWorkplaceMatchesJob(
                    saved,
                    job,
                    row.industryEntries,
                    row.areaEntries
                  )
            )
          : [];
        return [
          row.hash,
          {
            checked,
            jobs: jobs.get(row.hash),
            matching: new Set(matches.map(cvWorkplaceExportJobFingerprint)),
            ...(hidden &&
              matches.length === 1 && {
                employerMetadata: observedEmployerMetadata(matches[0]),
              }),
          },
        ];
      })
    ),
  };
};

const workplaceAddedToExport = (cv, checked, previous, matches) => {
  if (cv.cv.jobs.length !== previous.length + Number(checked)) {
    return false;
  }
  const counts = new Map();
  for (const key of previous) {
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let added;
  for (const job of cv.cv.jobs) {
    const key = cvWorkplaceExportJobFingerprint(job);
    const remaining = counts.get(key);
    if (remaining) {
      counts.set(key, remaining - 1);
    } else if (!checked || added) {
      return false;
    } else {
      added = job;
    }
  }
  return !checked || Boolean(added && matches(added));
};

const cvWorkplaceMembershipDelta = (attempt, baseline, verifyAll = false) => {
  if (baseline?.recordId !== attempt.recordId) {
    return null;
  }
  const { resumes } = baseline;
  if (
    resumes.size !== attempt.resumes.length ||
    attempt.resumes.some(({ hash }) => !resumes.has(hash))
  ) {
    throw missingExportBaseline();
  }
  if (
    !verifyAll &&
    attempt.resumes.every(
      ({ hash, checked }) => resumes.get(hash).checked === checked
    )
  ) {
    return null;
  }
  return new Map(
    [...resumes].map(([hash, { checked, jobs, matching }]) => {
      if (!checked) {
        return [hash, jobs];
      }
      if (matching.size !== 1) {
        throw missingExportBaseline();
      }
      const index = jobs.indexOf(matching.values().next().value);
      return [hash, [...jobs.slice(0, index), ...jobs.slice(index + 1)]];
    })
  );
};

const verifyHiddenEmployerSave = (attempt, exports, saved, baseline) => {
  const exactRecord =
    hidesEmployerMetadata(saved) && sameWorkplaceFields(attempt, saved);
  const exactBaseline =
    baseline?.recordId === attempt.recordId &&
    baseline.employer === attempt.company;
  if (
    !exactRecord ||
    !exactBaseline ||
    !attempt.resumes.some(({ checked }) => checked)
  ) {
    traceCvWatch('hidden-employer-record-unconfirmed', {
      exactRecord,
      exactBaseline,
    });
    return false;
  }
  const metadata = new Set(
    [...baseline.resumes.values()]
      .filter(({ checked }) => checked)
      .map(({ employerMetadata }) => employerMetadata)
  );
  const [expected] = metadata;
  if (metadata.size !== 1 || !expected) {
    traceCvWatch('hidden-employer-baseline-unconfirmed', {
      variants: metadata.size,
    });
    return false;
  }
  const previous = cvWorkplaceMembershipDelta(attempt, baseline, true);
  const verified = attempt.resumes.every(({ hash, checked }) => {
    const rows = exports.filter((row) => row.hash === hash);
    return (
      rows.length === 1 &&
      workplaceAddedToExport(
        rows[0],
        checked,
        previous.get(hash),
        (job) =>
          sameJobFields(attempt, job) &&
          observedEmployerMetadata(job) === expected
      )
    );
  });
  traceCvWatch('hidden-employer-export-checked', { verified });
  return verified;
};

/** Exact record membership plus fresh exports; a closed form proves nothing. */
export const verifyCvSave = (
  attempt,
  exports,
  savedWorkplace,
  baseline,
  membership
) => {
  const one = (hash) => {
    const rows = exports.filter((row) => row.hash === hash);
    return rows.length === 1 ? rows[0] : null;
  };
  if (attempt.kind === 'about') {
    const cv = one(attempt.hash)?.cv;
    const about = cv ? observedResumeAbout(cv) : undefined;
    return about !== undefined && normalize(about) === normalize(attempt.about);
  }
  if (exports.length !== attempt.resumes.length) {
    return false;
  }
  if (hidesEmployerMetadata(attempt)) {
    return verifyHiddenEmployerSave(
      attempt,
      exports,
      savedWorkplace,
      membership
    );
  }
  if (
    !sameCvWorkplace(
      attempt,
      savedWorkplace,
      exports.flatMap((row) => row.areaEntries ?? [])
    )
  ) {
    return false;
  }
  const previous = baseline ?? cvWorkplaceMembershipDelta(attempt, membership);
  return attempt.resumes.every(({ hash, checked }) => {
    const cv = one(hash);
    if (!cv) {
      return false;
    }
    if (previous) {
      return workplaceAddedToExport(cv, checked, previous.get(hash), (job) =>
        cvWorkplaceMatchesJob(attempt, job, cv.industryEntries, cv.areaEntries)
      );
    }
    const matches = cv.cv.jobs.filter((job) => sameJobFields(attempt, job));
    if (!checked) {
      // The exact record's fresh native checkbox proves exclusion; unrelated
      // and even text-identical records in this CV must remain untouched.
      return true;
    }
    if (
      matches.length !== 1 ||
      !attempt.metadataEditable ||
      attempt.industryText === null
    ) {
      // Hidden company metadata cannot establish a complete saved record.
      return false;
    }
    return cvWorkplaceMatchesJob(
      attempt,
      matches[0],
      cv.industryEntries,
      cv.areaEntries
    );
  });
};
