import { fetchCvSavedHtml } from './cv-watch-export.js';
import { jobsFailure } from './options.js';
import { traceCvWatch } from './cv-watch-trace.js';

const unavailable = () =>
  jobsFailure(
    'cv-record',
    'The new saved workplace identity was not confirmed.'
  );

/** Read same-origin edit links and explicit numeric IDs on native workplace cards. */
export const readCvWorkplaceListDocument = (html, clickedAdd) => {
  const live = html === undefined;
  const doc = live
    ? globalThis.document
    : new globalThis.DOMParser().parseFromString(html, 'text/html');
  const hidden = '[hidden],[inert],[aria-hidden="true"]';
  const cardSelector = '[data-qa="profile-experience-company-card"]';
  const main = readCompleteMain();
  if (!main) {
    return null;
  }
  const cards = new Map(
    Array.from(main.querySelectorAll(cardSelector), (card) => [card, []])
  );
  const controls = [...main.querySelectorAll('a,button')].filter(
    (node) =>
      node.matches(
        '[data-qa^="edit-experience-button-"],a[href*="/profile/edit/experience/"]'
      ) || /^(edit|редактировать)$/iu.test(node.textContent.trim())
  );
  // An empty live list may still be hydrating even after its Add button renders.
  if (controls.length > 1000 || (live && !cards.size)) {
    return null;
  }
  const ids = [];
  for (const control of controls) {
    const card = control.closest(cardSelector);
    const entries = cards.get(card);
    if (!usable(control) || ((live || card) && !entries)) {
      return null;
    }
    entries?.push(control);
    const id = readEditId(control, card);
    if (!id) {
      return null;
    }
    ids.push(id);
  }
  return [...cards].every(([card, entries]) => completeCard(card, entries)) &&
    new Set(ids).size === ids.length
    ? ids.sort()
    : null;

  function completeCard(card, entries) {
    const selector = '[data-qa="position-title"]';
    const titles = [...card.querySelectorAll(selector)];
    if (!titles.length) {
      return entries.length === 1;
    }
    if (
      titles.length !== entries.length ||
      titles.some(
        (title) => title.closest(cardSelector) !== card || !usable(title)
      )
    ) {
      return false;
    }
    if (entries.length === 1) {
      return true;
    }
    const matched = new Set();
    for (const control of entries) {
      // One company card can group several distinct native positions.
      // Locate the nearest row with an unambiguous title within that card.
      for (
        let row = control.parentElement;
        row !== card;
        row = row.parentElement
      ) {
        const rowTitles = row.querySelectorAll(selector);
        if (rowTitles.length) {
          if (rowTitles.length !== 1) {
            return false;
          }
          matched.add(rowTitles[0]);
          break;
        }
      }
    }
    return matched.size === entries.length;
  }

  function usable(node) {
    return (
      !node.closest(hidden) &&
      !node.matches(':disabled,[disabled],[aria-disabled="true"]') &&
      (!live ||
        (node.getClientRects().length &&
          !['hidden', 'collapse'].includes(
            globalThis.getComputedStyle(node).visibility
          )))
    );
  }

  function readCompleteMain() {
    if (live && !isReadyList()) {
      return null;
    }
    const mains = doc.querySelectorAll('main');
    if (mains.length !== 1) {
      return null;
    }
    const add = mains[0].querySelectorAll('[data-qa="list-add"]');
    if (
      add.length !== 1 ||
      !usable(add[0]) ||
      (clickedAdd && clickedAdd !== add[0]) ||
      doc.querySelector(
        'input[name*="captcha"],.smart-captcha,[data-smartcaptcha],.g-recaptcha,.h-captcha,.cf-turnstile,[data-qa="account-login-form"],input[name="position"],textarea[data-qa="resume-editor-about"],[data-qa="pager-next"],[data-qa="profile-experience-viewAll"],a[rel="next"],[aria-busy="true"]'
      )
    ) {
      return null;
    }
    return mains[0];
  }

  function isReadyList() {
    const url = readWorkplaceUrl(globalThis.location.href);
    return (
      url &&
      /^\/profile\/edit\/experience\/?$/u.test(url.pathname) &&
      doc.readyState !== 'loading'
    );
  }

  function readEditId(control, card) {
    const qa = control.getAttribute('data-qa') ?? '';
    const qaId = qa.match(/^edit-experience-button-(\d{1,100})$/u)?.[1];
    const href = control.getAttribute('href');
    if (!href) {
      return card && control.matches('button') ? qaId : null;
    }
    const id = readWorkplaceUrl(href)?.pathname.match(
      /^\/profile\/edit\/experience\/(\d{1,100})\/?$/u
    )?.[1];
    return qa.startsWith('edit-experience-button-') && qaId !== id ? null : id;
  }

  function readWorkplaceUrl(href) {
    let url;
    try {
      url = new URL(href, 'https://hh.ru/profile/edit/experience');
    } catch {
      return null;
    }
    if (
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
    return url;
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

export const readCvVisibleWorkplaceIds = async ({ session, check }) => {
  check();
  const ids = await session.commander.evaluate({
    fn: readCvWorkplaceListDocument,
    args: [],
  });
  check();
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
