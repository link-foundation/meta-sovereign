import { setTimeout as delay } from 'node:timers/promises';
import { assignmentFailure, assignmentVacancyUrl } from './validation.js';

const loading = (value, url) =>
  !value.challenge &&
  assignmentVacancyUrl(value.url) === url &&
  typeof value.title === 'string' &&
  typeof value.description === 'string' &&
  (value.description === '' || value.descriptionHtml !== null) &&
  value.company !== null &&
  value.skills !== null &&
  (value.title === '' || value.description === '');
const debug = (value) => {
  if (process.env.MS_ASSIGNMENT_VACANCY_DEBUG === '1') {
    console.error(value);
  }
};

/** Wait only for missing native content; malformed or foreign evidence is final. */
export const readHydratedDocument = async (
  session,
  read,
  {
    loading,
    timeout,
    event,
    signal,
    check = () => signal?.throwIfAborted(),
    trace,
    waitBudget = () => 20000,
    now = () => globalThis.performance.now(),
    wait = (ms) => delay(ms, undefined, { signal }),
  }
) => {
  const began = now();
  const remaining = () => began + waitBudget() - now();
  let reads = 0;
  let waiting = false;
  const checkDeadline = () => {
    if (waiting && remaining() <= 0) {
      trace({ event: `${event}-expired`, reads });
      throw timeout();
    }
  };
  while (true) {
    check();
    checkDeadline();
    const value = await session.commander.evaluate({ fn: read, args: [] });
    reads++;
    check();
    checkDeadline();
    if (!loading(value)) {
      if (waiting) {
        trace({ event: `${event}-finished`, reads });
      }
      return value;
    }
    if (!waiting) {
      waiting = true;
      trace({ event: `${event}-started` });
    }
    checkDeadline();
    await wait(Math.min(250, remaining()));
  }
};

export const readLoadedVacancy = (session, read, { url, ...options }) =>
  readHydratedDocument(session, read, {
    trace: debug,
    ...options,
    loading: (value) => loading(value, url),
    timeout: () =>
      assignmentFailure(
        'vacancy-timeout',
        'The intended vacancy title and description did not finish loading.'
      ),
    event: 'vacancy-content-wait',
  });
