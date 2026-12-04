import { fetchCvSavedHtml } from './cv-watch-export.js';
import { jobsFailure } from './options.js';
import { traceCvWatch } from './cv-watch-trace.js';

const unavailable = () =>
  jobsFailure(
    'cv-record',
    'The new saved workplace identity was not confirmed.'
  );

/** Read same-origin edit links and explicit numeric IDs on native workplace cards. */
export const readCvWorkplaceListDocument = (html) => {
  const doc = new globalThis.DOMParser().parseFromString(html, 'text/html');
  const main = doc.querySelectorAll('main');
  const hidden = '[hidden],[inert],[aria-hidden="true"]';
  const cardSelector = '[data-qa="profile-experience-company-card"]';
  const add = main[0]?.querySelectorAll('[data-qa="list-add"]');
  if (
    main.length !== 1 ||
    add.length !== 1 ||
    add[0].closest(hidden) ||
    doc.querySelector(
      'input[name*="captcha"],.smart-captcha,[data-smartcaptcha],.g-recaptcha,.h-captcha,.cf-turnstile,[data-qa="account-login-form"],input[name="position"],textarea[data-qa="resume-editor-about"],[data-qa="pager-next"],a[rel="next"],[aria-busy="true"]'
    )
  ) {
    return null;
  }
  const cards = main[0].querySelectorAll(cardSelector);
  const observedCards = new Set();
  const controls = [...main[0].querySelectorAll('a,button')].filter(
    (node) =>
      node.matches(
        '[data-qa^="edit-experience-button-"],a[href*="/profile/edit/experience/"]'
      ) || /^(edit|редактировать)$/iu.test(node.textContent.trim())
  );
  if (controls.length > 1000) {
    return null;
  }
  const ids = [];
  for (const control of controls) {
    const card = control.closest(cardSelector);
    if (
      control.closest(hidden) ||
      control.matches('[disabled],[aria-disabled="true"]') ||
      (card && (!main[0].contains(card) || observedCards.has(card)))
    ) {
      return null;
    }
    if (card) {
      observedCards.add(card);
    }
    const id = readEditId(control, card);
    if (!id) {
      return null;
    }
    ids.push(id);
  }
  return observedCards.size === cards.length && new Set(ids).size === ids.length
    ? ids.sort()
    : null;

  function readEditId(control, card) {
    const qa = control.getAttribute('data-qa') ?? '';
    const qaId = qa.match(/^edit-experience-button-(\d{1,100})$/u)?.[1];
    const href = control.getAttribute('href');
    if (!href) {
      return card && control.matches('button') ? qaId : null;
    }
    const id = readHrefId(href);
    return qa.startsWith('edit-experience-button-') && qaId !== id ? null : id;
  }

  function readHrefId(href) {
    let url;
    try {
      url = new URL(href, 'https://hh.ru/profile/edit/experience');
    } catch {
      return null;
    }
    const id = url.pathname.match(
      /^\/profile\/edit\/experience\/(\d{1,100})\/?$/u
    )?.[1];
    if (
      !id ||
      url.origin !== 'https://hh.ru' ||
      url.username ||
      url.password ||
      url.hash ||
      new Set(url.searchParams.keys()).size !== [...url.searchParams].length ||
      [...url.searchParams].some(
        ([key, value]) =>
          !(
            (key === 'resumeFrom' && /^[a-zA-Z\d_-]{1,100}$/u.test(value)) ||
            (key === 'hhtmFrom' && value === 'resume')
          )
      )
    ) {
      return null;
    }
    return id;
  }
};

export const readCvSavedWorkplaceIds = async ({ session, check }) => {
  check();
  const html = await session.commander.evaluate({
    fn: fetchCvSavedHtml,
    args: [{ workplaceList: true }],
  });
  check();
  if (typeof html !== 'string' || Buffer.byteLength(html) > 2 * 1024 ** 2) {
    throw unavailable();
  }
  const ids = await session.commander.evaluate({
    fn: readCvWorkplaceListDocument,
    args: [html],
  });
  check();
  traceCvWatch('workplace-list-read', {
    parsed: Array.isArray(ids),
    records: Array.isArray(ids) ? ids.length : 0,
  });
  return confirmedCvWorkplaceIds(ids);
};

export const confirmedCvWorkplaceIds = (ids) => {
  if (
    !Array.isArray(ids) ||
    ids.length > 1000 ||
    ids.some((id) => typeof id !== 'string' || !/^\d{1,100}$/u.test(id)) ||
    new Set(ids).size !== ids.length
  ) {
    throw unavailable();
  }
  return [...ids].sort();
};

/** A newly saved identity must be additional to the complete pre-Save list. */
export const createdCvWorkplaceAttempt = (attempt, before, after) => {
  before = confirmedCvWorkplaceIds(before);
  after = confirmedCvWorkplaceIds(after);
  const added = after.filter((id) => !before.includes(id));
  traceCvWatch('workplace-created-identity', {
    before: before.length,
    after: after.length,
    added: added.length,
    removed: before.filter((id) => !after.includes(id)).length,
  });
  if (
    attempt.recordId !== null ||
    added.length !== 1 ||
    before.some((id) => !after.includes(id))
  ) {
    throw unavailable();
  }
  return { ...attempt, recordId: added[0] };
};
