import { cvSaveAttempt } from '../../js/src/jobs/cv-watch-verification.js';
import { confirmedCvIndustryIds } from '../../js/src/jobs/cv-watch-industries.js';
import { cvWorkplaceListHtml } from './cv-created-workplace-fixture.mjs';
import { resumeCvFixture, resumeExportHtml } from './resume-export-fixture.mjs';
import { cvWorkplaceDictionaryRows } from './cv-workplace-fields-fixture.mjs';

const localizedPeriod = (job, language) => {
  const monthName = new Intl.DateTimeFormat(language, {
    month: 'long',
    timeZone: 'UTC',
  });
  const date = (value) => {
    const [year, month] = value.split('-');
    return `${monthName.format(Date.UTC(Number(year), Number(month) - 1))} ${year}`;
  };
  const end = job.current
    ? language === 'ru'
      ? 'настоящее время'
      : 'present'
    : date(job.end);
  return `${date(job.start)} — ${end}`;
};

export const cvWorkplaceFollowupState = ({
  hash,
  otherHash,
  job,
  emptyTarget,
  singleTarget,
  russianJob,
}) => {
  const ids = [hash, otherHash];
  const original = {
    job,
    hashes: emptyTarget ? [otherHash] : singleTarget ? [hash] : ids,
  };
  const records = new Map([['123', original]]);
  if (russianJob) {
    records.set('456', { job: russianJob, hashes: [otherHash] });
  }
  let staleDetach = false;
  const dictionaries = cvWorkplaceDictionaryRows();
  const areas = (language) =>
    dictionaries.find((row) => row.id === `jobs-areas:${language}`).tree;
  const areaId = (name) =>
    [...areas('en'), ...areas('ru')].find((row) => row.name === name)?.id;
  const industries = (language) =>
    dictionaries
      .find((row) => row.id === `jobs-industries:${language}`)
      .tree.flatMap((group) =>
        group.industries.map((row) => ({ ...row, parent: group.name }))
      );
  const localizedJob = (value, language) => {
    const [sample] = resumeCvFixture(language).jobs;
    const result = {
      ...sample,
      ...value,
      area:
        areas(language).find(({ id }) => id === areaId(value.area))?.name ??
        value.area ??
        sample.area,
      industries:
        value.industries?.map(({ id }) =>
          industries(language).find((row) => row.id === id)
        ) ?? sample.industries,
    };
    return { ...result, period: localizedPeriod(result, language) };
  };
  return {
    save(body) {
      const attempt = cvSaveAttempt(JSON.parse(body));
      const id = attempt.recordId ?? '987';
      const hashes = attempt.resumes
        .filter((row) => row.checked)
        .map((row) => row.hash);
      const entries = industries(attempt.locale);
      const industryIds =
        attempt.industryText === null
          ? null
          : confirmedCvIndustryIds(attempt.industryText, entries);
      const previous = records.get(id)?.job ?? job;
      records.set(id, {
        job: {
          ...previous,
          ...attempt,
          industries:
            industryIds?.map((id) => entries.find((row) => row.id === id)) ??
            previous.industries,
        },
        hashes,
      });
    },
    record(id) {
      const saved = records.get(id);
      return (
        saved && {
          job: saved.job,
          target: saved.hashes.includes(hash),
          shared: saved.hashes.includes(otherHash),
        }
      );
    },
    workplaces() {
      return [...records].map(([id, { job: workplace }]) => ({
        ...workplace,
        id,
      }));
    },
    list() {
      return cvWorkplaceListHtml([...records.keys()]);
    },
    export(hash) {
      const language = hash === otherHash ? 'ru' : 'en';
      if (!ids.includes(hash)) {
        throw new Error('Unexpected fixture CV hash');
      }
      const selected = [...records].flatMap(([id, saved]) => {
        const value = staleDetach && id === '123' ? original : saved;
        return value.hashes.includes(hash)
          ? [localizedJob(value.job, language)]
          : [];
      });
      const unrelated = localizedJob(
        { company: 'Unrelated workplace' },
        language
      );
      return resumeExportHtml(
        language,
        emptyTarget && hash !== otherHash ? selected : [...selected, unrelated]
      );
    },
    keepOriginalInExport() {
      staleDetach = true;
    },
    duplicateOriginal() {
      records.set('456', original);
      return () => records.delete('456');
    },
  };
};
