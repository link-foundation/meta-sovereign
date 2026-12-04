import { cvPrepareFailure } from './cv-prepare-record.js';
import { readCvSavedWorkplaceIds } from './cv-workplace-created.js';
import { cvWorkplacePlanJob } from './cv-workplace-plan.js';
import { readCvSavedWorkplace } from './cv-workplace-readback.js';
import { cvWorkplaceMatchesJob } from './cv-watch-verification.js';
import { checkHhResumeExportPage } from './cv-experience-browser.js';

/** Bind an approved baseline to one saved record before opening any editor. */
export const resolveHhExperienceWorkplace = async ({
  session,
  change,
  check,
  checkPage,
  readIds = readCvSavedWorkplaceIds,
  readWorkplace = readCvSavedWorkplace,
  now = Date.now,
}) => {
  if (change.plan?.operation === 'add' || change.workplace.recordId !== null) {
    return change;
  }
  const { plan, hash } = change;
  const url = session.page.url();
  const deadline = now() + 30000;
  const confirm = () => {
    check();
    if (session.page.url() !== url || now() >= deadline) {
      throw cvPrepareFailure('baseline');
    }
  };
  await checkPage?.(url);
  const ids = await readIds({ session, check: confirm });
  let matched;
  for (const recordId of ids) {
    await checkPage?.(url);
    const record = await readWorkplace({
      session,
      attempt: { recordId },
      check: confirm,
    });
    const target = record.resumes.filter(({ checked }) => checked);
    if (!target.some((resume) => resume.hash === hash)) {
      continue;
    }
    const expected = plan
      ? cvWorkplacePlanJob(plan, 'baseline', record.locale)
      : change.workplace.job;
    if (!cvWorkplaceMatchesJob(record, expected, expected.industries)) {
      continue;
    }
    if (matched) {
      throw cvPrepareFailure('experience-record-ambiguous');
    }
    matched = { recordId, shared: target.length !== 1 };
  }
  await checkPage?.(url);
  confirm();
  if (!matched || matched.shared) {
    throw cvPrepareFailure(matched ? 'shared' : 'baseline');
  }
  return {
    ...change,
    workplace: { ...change.workplace, recordId: matched.recordId },
  };
};

export const resolveHhAliasWorkplace = ({ session, change, check }) =>
  resolveHhExperienceWorkplace({
    session,
    change,
    check,
    checkPage: (url) => checkHhResumeExportPage(session, url, check),
  });
