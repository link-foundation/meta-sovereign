import { modelFingerprint } from '../automation/answer-model-context.js';
import {
  assignmentFailure,
  assignmentVacancy,
  assignmentVacancyReference,
  assignmentVacancyUrl,
} from './validation.js';
import {
  rememberAssignmentVacancy,
  storedAssignmentVacancy,
} from './vacancy-association.js';
import { vacancyContent } from './vacancy-content.js';
import { readVacancyCacheRow, updateVacancyCache } from './vacancy-archive.js';
import { ensureLegacyVacancies } from './vacancy-legacy-cache.js';
import { observedVacancyHistory } from './vacancy-history.js';
import {
  runVacancy,
  forgetRunVacancy,
  rememberRunVacancy,
} from './vacancy-run-context.js';

const checkSavedIdentity = (saved, id, url) => {
  if (saved && (saved.version !== 1 || saved.id !== id || saved.url !== url)) {
    throw assignmentFailure(
      'vacancy-invalid',
      'The saved vacancy snapshot is invalid.'
    );
  }
};
const snapshotId = async (url) =>
  `assignment-vacancy:${await modelFingerprint(url)}`;

/** Recheck observed evidence without opening a browser or migrating storage. */
export const currentVacancySnapshot = async (store, url) => {
  const temporary = runVacancy(store, url);
  if (temporary) {
    return temporary;
  }
  const id = await snapshotId(url);
  const saved = await readVacancyCacheRow(store, id);
  checkSavedIdentity(saved, id, url);
  return saved ? vacancyContent(saved, url) : null;
};

export const vacancySnapshot = async (
  store,
  readVacancy,
  url,
  refresh,
  signal,
  browserOptions = {}
) =>
  ownedVacancySnapshot({
    store,
    readVacancy,
    url,
    refresh,
    signal,
    browserOptions,
    owner: store,
  });

const prepareCache = async (store, collect) => {
  if (collect) {
    await ensureLegacyVacancies(store);
  }
};
const nextSnapshot = (id, before, content) => {
  checkSavedIdentity(before, id, content.url);
  return {
    id,
    version: 1,
    tokens: ['assignment', 'vacancy'],
    children: [],
    ...content,
    ...observedVacancyHistory(before, content),
    // A description refresh cannot erase or manufacture delivery evidence.
    status: before?.status ?? 'encountered',
    ...(before?.appliedAt ? { appliedAt: before.appliedAt } : {}),
  };
};

const retainSnapshot = async (store, owner, id, before, content, collect) => {
  if (collect) {
    const saved = await updateVacancyCache(store, id, (current) =>
      nextSnapshot(id, current, content)
    );
    // An explicitly acknowledged collection supersedes older RAM context.
    forgetRunVacancy(store, content.url);
    return saved;
  }
  const temporary = nextSnapshot(id, before, content);
  rememberRunVacancy(store, owner, temporary);
  return temporary;
};

/** The caller owns temporary context until its worker has drained. */
export const ownedVacancySnapshot = async ({
  store,
  readVacancy,
  url,
  refresh,
  signal,
  browserOptions,
  owner,
}) => {
  signal?.throwIfAborted();
  const temporary = runVacancy(store, url);
  if (temporary && refresh !== true) {
    return temporary;
  }
  const collect = browserOptions.collectVacancies !== false;
  await prepareCache(store, collect);
  signal?.throwIfAborted();
  const id = await snapshotId(url);
  let saved = await readVacancyCacheRow(store, id);
  checkSavedIdentity(saved, id, url);
  if (!saved || refresh === true) {
    if (saved) {
      vacancyContent(saved, url);
    }
    const snapshot = await readVacancy(url, { ...browserOptions, signal });
    signal?.throwIfAborted();
    const {
      status: _status,
      appliedAt: _appliedAt,
      ...content
    } = vacancyContent(snapshot, url);
    saved = await retainSnapshot(store, owner, id, saved, content, collect);
  }
  vacancyContent(saved, url);
  return saved;
};

const findAssociatedVacancy = async (store, formUrl) => {
  if (!formUrl) {
    return null;
  }
  const previous = await storedAssignmentVacancy(store, formUrl);
  return rememberAssignmentVacancy(store, previous?.aliases ?? [formUrl]);
};

export const resolveAssignmentVacancy = async (
  { store, readVacancy, signal },
  input,
  inspection
) => {
  if (
    input.refreshVacancy !== undefined &&
    typeof input.refreshVacancy !== 'boolean'
  ) {
    throw assignmentFailure('input', 'refreshVacancy must be a boolean.');
  }
  if (input.vacancy !== undefined && input.vacancyUrl !== undefined) {
    throw assignmentFailure(
      'input',
      'Choose a vacancy URL or an explicit vacancy snapshot.'
    );
  }
  if (input.vacancy !== undefined) {
    return { vacancy: assignmentVacancy(input.vacancy), source: 'provided' };
  }
  const explicit = input.vacancyUrl !== undefined;
  const associated = explicit
    ? null
    : await findAssociatedVacancy(store, inspection?.url);
  const url = explicit
    ? assignmentVacancyReference(input.vacancyUrl)
    : associated && assignmentVacancyUrl(associated.vacancyUrl);
  if (!url) {
    return { vacancy: assignmentVacancy(), source: 'unknown' };
  }
  const saved = await vacancySnapshot(
    store,
    readVacancy,
    url,
    input.refreshVacancy,
    signal
  );
  return {
    vacancy: assignmentVacancy(saved),
    source: associated ? 'chat' : 'url',
    url,
    capturedAt: saved.capturedAt,
  };
};
