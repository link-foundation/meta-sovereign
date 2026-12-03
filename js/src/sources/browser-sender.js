/**
 * Send and receive messages through the official web UIs (issue #31,
 * PR #34).
 *
 * The API adapters (`./vk.js`, `./telegram.js`, `./whatsapp.js`) are
 * the first choice, but they are not always usable: a VK community
 * token cannot write to a personal friend, a Telegram bot cannot open a
 * conversation, WhatsApp Cloud needs a business number, and any token
 * can expire. In every one of those cases the person can still send the
 * message by hand in vk.com, web.telegram.org or web.whatsapp.com — so
 * this module does exactly that, through browser-commander, in the
 * persistent profile where the user signed in once.
 *
 * - `WEB_UIS` (./web-uis.js) is the declarative per-network table: chat
 *   URL, composer, send control, message list, chat list, message menu
 *   and logged-in markers.
 * - `createBrowserSender()` drives those pages: `send`, `setTyping`,
 *   `readRecent`, `readChats`, `editMessage`, `deleteMessages`, `react`,
 *   `forwardMessages`, `markRead` (./browser-actions.js) and `close`,
 *   with one lazily opened page per network.
 * - `createFallbackSender()` tries the API first and falls back to the
 *   browser when the API throws (or is not configured).
 * - `createDefaultSender()` wires the source adapters and the browser
 *   together for automations and the chat composer.
 *
 * The browser session itself comes from `../cv/browser.js`, so the
 * optional-dependency story (`browser-commander` + `playwright`,
 * `BrowserUnavailableError`, persistent profiles) is shared with CV runs.
 */

/* global document -- `extractMessages` runs in the page */

import { setTimeout as sleep } from 'node:timers/promises';
import { randomUUID } from 'node:crypto';
import { verifyBrowserComposer } from './browser-composer-draft.js';

import {
  defaultProfileDir,
  openBrowserSession,
  slotProfileDir,
} from '../cv/browser.js';
import { resolveBrowserPolicy } from '../browser/policy.js';
import { selectorCandidates } from '../cv/runner.js';
import { createAdapterSender } from '../crm/reengage.js';
import { WEB_UIS } from './web-uis.js';
import { createBrowserActions } from './browser-actions.js';
import { createMessageActions } from './message-actions.js';
import { markSendOutcome } from './http.js';
import {
  createBrowserChoiceActions,
  enrichBrowserChoices,
  readBrowserHistory,
} from './browser-choices.js';
import { resolveBrowserChoiceDocument } from './browser-choice-document.js';
import { createBrowserChatScans } from './browser-chat-scan.js';
import { createBrowserTextActions } from './browser-text-reply.js';
import { isHhWebTarget } from './hh-web-ui.js';
import { hhCommonChatId } from './hh-chat-read.js';
import {
  createBrowserSendConsent,
  sendConsentOptions,
} from './browser-send-consent.js';
import { toBrowserMessageLink } from './browser-message.js';
import { isSendConsentRefusal } from '../automation/send-consent.js';
import { refuseXPublicChat } from './x-chat-targets.js';

export { WEB_UIS };

/** The user has to sign in once in the persistent browser profile. */
export class BrowserLoginRequiredError extends Error {
  constructor({ source, loginUrl, profileDir }) {
    super(
      `${source}: not signed in to the web UI — open ${loginUrl} in the browser profile ${profileDir} (headless: false) and log in once; the session is kept for later runs`
    );
    this.name = 'BrowserLoginRequiredError';
    this.code = 'login-required';
    this.source = source;
    this.loginUrl = loginUrl;
    this.profileDir = profileDir;
  }
}

/** Both the API and the browser failed; `causes` holds both errors. */
export class SendFallbackError extends AggregateError {
  constructor(causes, message) {
    super(causes, message);
    this.name = 'SendFallbackError';
    this.code = 'send-failed';
    this.causes = causes;
  }
}

const codedError = (message, code) =>
  Object.assign(new Error(message), { code });

const requireTextUi = (ui, code = 'answer-choice-required') => {
  if (ui.documents) {
    throw codedError(
      'Review the current provider answer controls; free-text browser input is unavailable',
      code
    );
  }
  return ui;
};

/** Errors that must never trigger a browser retry. */
export const NO_FALLBACK_CODES = Object.freeze([
  'safe-mode',
  'bad-draft',
  'unknown-delivery', // alias of send-unknown (R-Z1)
]);

// An adapter marks an error `fallback: false` when the message may
// already be out (a connected account): sending it again through the
// browser could post it twice.
// An `ambiguous` error (timeout, reset, 5xx after the request left, see
// `markSendOutcome` in ./http.js) may have been delivered too (R-Z4);
// only a clear "not sent" (auth/4xx, unsupported) falls back.
const defaultShouldFallback = (error) =>
  error?.fallback !== false &&
  error?.ambiguous !== true &&
  !NO_FALLBACK_CODES.includes(error?.code);

/**
 * Page-side extractor for the visible message history. It runs inside
 * the browser through `commander.evaluate`, so it must stay
 * self-contained (no closures over module scope).
 */
export const extractMessages = (spec) => {
  const squash = (value) =>
    String(value ?? '')
      .replace(/\s+/g, ' ')
      .trim();
  const pick = (node, selector, attribute) => {
    if (!selector) {
      return null;
    }
    const found = node.querySelector(selector);
    if (!found) {
      return null;
    }
    return attribute
      ? (found.getAttribute(attribute) ?? null)
      : (found.textContent ?? '');
  };
  const pattern = spec.idPattern ? new RegExp(spec.idPattern) : null;
  const idOf = (node) => {
    const raw = spec.idAttribute ? node.getAttribute(spec.idAttribute) : null;
    const match = raw && pattern ? pattern.exec(raw) : null;
    return match ? match[1] : raw;
  };
  const chatPattern = spec.chatPattern ? new RegExp(spec.chatPattern) : null;
  const chatOf = (node) => {
    const raw = spec.idAttribute ? node.getAttribute(spec.idAttribute) : null;
    const match = raw && chatPattern ? chatPattern.exec(raw) : null;
    return match ? match[1] : null;
  };
  const rows = Array.from(document.querySelectorAll(spec.item));
  return rows.slice(-spec.limit).map((node) => ({
    id: idOf(node),
    ...(chatPattern ? { chat: chatOf(node) } : {}),
    sender: squash(pick(node, spec.sender, spec.senderAttribute)),
    body: String(pick(node, spec.body) ?? '').trim(),
    time: squash(pick(node, spec.time, spec.timeAttribute)) || null,
    timestamp: spec.timestampAttribute
      ? node.getAttribute(spec.timestampAttribute)
      : null,
    outgoing: spec.outgoing ? Boolean(node.matches?.(spec.outgoing)) : false,
  }));
};

/** Keep HH history and choice metadata in one read-only verified snapshot. */
const readCurrentHistory = async (commander, page, ui, target, limit) => {
  if (ui.documents) {
    const document = await resolveBrowserChoiceDocument(
      commander,
      page,
      ui,
      target
    );
    const history = await readBrowserHistory(document, ui, target);
    if (process.env.MS_BROWSER_HISTORY_DEBUG === '1') {
      console.error('[browser-history]', {
        source: ui.id,
        rows: history.length,
        services: history.filter((row) => row.service === true).length,
      });
    }
    return history.slice(-limit);
  }
  const history = await commander.evaluate({
    fn: extractMessages,
    args: [{ ...ui.messages, limit }],
  });
  return enrichBrowserChoices(commander, ui, target, history);
};

/** First candidate of a comma-separated selector list that matches. */
export const firstMatch = async (commander, selector) => {
  for (const candidate of selectorCandidates(selector)) {
    if ((await commander.count({ selector: candidate })) > 0) {
      return candidate;
    }
  }
  return null;
};

/** Poll until one of `want` matches; give up early when `stop` matches. */
const waitForAny = async (
  commander,
  want,
  { stop = null, timeoutMs, pollMs }
) => {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const found = await firstMatch(commander, want);
    if (found) {
      return found;
    }
    if (
      (stop && (await firstMatch(commander, stop))) ||
      Date.now() >= deadline
    ) {
      return null;
    }
    await sleep(pollMs);
  }
};

/**
 * Real key events, so the other side sees "typing…". Line breaks are
 * Shift+Enter: a bare Enter would send the message half-written.
 */
const typeLines = async (commander, text, delayMs) => {
  for (const [index, line] of text.split('\n').entries()) {
    if (index > 0) {
      await commander.pressKey({ key: 'Shift+Enter' });
    }
    if (line && delayMs > 0) {
      for (const char of line) {
        await commander.typeText({ text: char });
        await sleep(delayMs);
      }
    } else if (line) {
      await commander.typeText({ text: line });
    }
  }
};

// A failure while pressing Send may come after the press took effect: the
// message may be out, so it is never retried or sent another way (R-Z4).
const sentInDoubt = (error) =>
  Object.assign(markSendOutcome(error, { ambiguous: true }), {
    code: 'send-unknown',
    outcome: 'unknown',
    fallback: false,
  });

/** Click the send button when it is there, otherwise press the key. */
const pressSend = async (ui, commander, verifyCurrent) => {
  const button = ui.send?.selector
    ? await firstMatch(commander, ui.send.selector)
    : null;
  // A lookup can wait behind native UI work. Refusal still precedes dispatch.
  await verifyCurrent?.();
  try {
    if (button) {
      await commander.clickButton({ selector: button, scrollIntoView: true });
      return;
    }
    await commander.pressKey({ key: ui.send?.key ?? 'Enter' });
  } catch (error) {
    throw sentInDoubt(error);
  }
};

/**
 * One page per network, opened on first use and then reused. One page
 * also means one action at a time: concurrent calls for a network queue
 * up instead of interleaving keystrokes in the same composer.
 */
const createSessionPool = ({ open, log }) => {
  const sessions = new Map();
  const queues = new Map();
  return {
    existing: (source) => sessions.get(source),
    get(source) {
      if (!sessions.has(source)) {
        const opening = Promise.resolve(open({ source })).then((session) => ({
          session,
          commander: session.commander,
          url: null,
        }));
        // A failed launch is forgotten so the next call tries again.
        opening.catch(() => {
          if (sessions.get(source) === opening) {
            sessions.delete(source);
          }
        });
        sessions.set(source, opening);
      }
      return sessions.get(source);
    },
    queue(source, fn) {
      const run = (queues.get(source) ?? Promise.resolve()).then(fn);
      queues.set(
        source,
        run.catch(() => {})
      );
      return run;
    },
    sources: () => [...sessions.keys()],
    async closeAll() {
      const pending = [...sessions.values()];
      sessions.clear();
      queues.clear();
      const results = await Promise.allSettled(
        pending.map(async (opening) => (await opening).session.close?.())
      );
      const failed = results.filter((r) => r.status === 'rejected').length;
      if (failed > 0) {
        log(`[browser] ${failed} session(s) failed to close`);
      }
    },
  };
};

const confirmedHhList = (page, url) => {
  const destination = new URL(page.url());
  return (
    destination.origin === new URL(url).origin &&
    !destination.username &&
    !destination.password &&
    /^\/chat\/?$/u.test(destination.pathname)
  );
};

/**
 * Pages of one network: `inChat(source, target, options, fn)` and
 * `inList(source, fn)` run `fn(commander, page)` with the chat (or the
 * chat list) open and the login checked, in the network's queue.
 */
const createChatPages = ({ pool, uiFor, waitFor, log, resolveProfileDir }) => {
  /** Navigate to `url` (if not already there) and check the login. */
  const openPage = async (
    source,
    url,
    { reload = false, authenticate, signal } = {}
  ) => {
    const ui = uiFor(source);
    const state = await pool.get(source);
    const visit = async () => {
      log(`[browser:${source}] open ${url}`);
      await state.commander.goto({ url, waitUntil: 'domcontentloaded' });
      state.url = url;
    };
    if (state.url !== url || reload) {
      await visit();
    }
    const signedIn = () =>
      waitFor(state.commander, ui.loggedIn, { stop: ui.loggedOut });
    if (await signedIn()) {
      return state;
    }
    state.url = null;
    const page = state.session?.page;
    signal?.throwIfAborted();
    if (
      authenticate &&
      page &&
      (await authenticate(page)) &&
      !page.isClosed()
    ) {
      signal?.throwIfAborted();
      await visit();
      if ((await signedIn()) && confirmedHhList(page, url)) {
        return { ...state, sessionReused: true };
      }
      state.url = null;
    }
    throw new BrowserLoginRequiredError({
      source,
      loginUrl: ui.loginUrl,
      profileDir: await resolveProfileDir(source),
    });
  };

  /** Open the chat; a pre-filled URL is reloaded every time. */
  const openChat = (source, target, { text = '', browserUrl } = {}) => {
    const ui = uiFor(source);
    if (target === null || target === undefined || target === '') {
      throw codedError(
        `${source}: a chat or recipient is required`,
        'bad-draft'
      );
    }
    // The reload is what puts the text back into the composer.
    const prefill = ui.prefill && text ? text : '';
    return openPage(source, ui.chatUrl(target, { text: prefill, browserUrl }), {
      reload: Boolean(prefill),
    });
  };

  /** Run `fn(commander, page)` with the chat open, in the network's queue. */
  const inChat = (source, target, options, fn) =>
    pool.queue(source, async () => {
      if (options.signal?.aborted) {
        throw codedError(
          'The browser conversation scan was cancelled',
          'cancelled'
        );
      }
      await options.beforeOpen?.();
      const state = await openChat(source, target, options);
      return fn(state.commander, state.session?.page ?? null);
    });

  /** Run `fn(commander, page)` with the chat list open. */
  const inList = (source, fn, { signal, authenticate } = {}) =>
    pool.queue(source, async () => {
      if (signal?.aborted) {
        throw codedError('The browser chat scan was cancelled', 'cancelled');
      }
      const ui = uiFor(source);
      const state = await openPage(source, ui.listUrl ?? ui.loginUrl, {
        authenticate,
        signal,
      });
      return fn(state.commander, state.session?.page ?? null, state);
    });

  const inExisting = (source, fn, { signal } = {}) =>
    pool.queue(source, async () => {
      if (signal?.aborted) {
        throw codedError('The unread browser scan was cancelled', 'cancelled');
      }
      const opening = pool.existing(source);
      if (!opening) {
        throw codedError(
          'An existing browser view is required',
          'browser-view-unavailable'
        );
      }
      const state = await opening;
      const page = state.session?.page;
      if (!page || page.isClosed()) {
        throw codedError(
          'An existing browser view is required',
          'browser-view-unavailable'
        );
      }
      try {
        return await fn(state.commander, page);
      } finally {
        state.url = page.isClosed() ? null : page.url();
      }
    });
  return { inChat, inList, inExisting };
};

const choiceSources = (platforms) =>
  Object.entries(platforms)
    .filter(([, ui]) => ui.choices && ui.location)
    .map(([id, ui]) => ({ id, name: ui.name ?? id }));

const textReplySources = (platforms) =>
  choiceSources(platforms).filter(({ id }) => {
    const ui = platforms[id];
    return ui.documents && ui.textReply?.send && ui.textReply.closedText;
  });

const browserUiFor = (platforms) => (source) => {
  const ui = platforms[source];
  if (!ui) {
    throw codedError(
      `${source}: no web UI is known; known: ${Object.keys(platforms).join(', ')}`,
      'unsupported-source'
    );
  }
  return ui;
};

const composerFocus =
  (waitFor) => async (source, ui, commander, beforeFocus) => {
    const composer = await waitFor(commander, ui.composer);
    if (!composer) {
      throw codedError(
        `${source}: message composer not found (selector ${ui.composer}); update WEB_UIS.${source}.composer`,
        'composer-missing'
      );
    }
    await beforeFocus?.(composer);
    await commander.clickButton({ selector: composer, scrollIntoView: true });
    return composer;
  };

/**
 * Drive the official web UIs through browser-commander.
 *
 * @param {object} [options]
 * @param {(args: {source: string}) => Promise<{commander: object, close: Function}>} [options.openSession]
 *   session factory; defaults to `openBrowserSession` from
 *   `../cv/browser.js` with the per-network persistent profile
 * @param {object} [options.platforms] web UI table, default `WEB_UIS`
 * @param {number} [options.typingDelayMs] pause between characters;
 *   0 types each line in one burst (still real key events)
 * @param {'type'|'fill'} [options.input] type key by key (shows
 *   "typing…") or fill the composer in one go
 * @param {number} [options.loginTimeoutMs] how long to wait for the
 *   logged-in marker after navigation
 * @param {number} [options.pollMs] polling interval while waiting
 * @param {boolean} [options.headless] for the default session factory
 * @param {(source: string) => string} [options.profileDirFor] persistent
 *   profile per network (default `~/.meta-sovereign/browser-profiles/<id>`)
 * @param {(source: string) => string | Promise<string>} [options.resolveProfileDir]
 *   complete workspace profile path for an explicitly owned slot
 * @param {Function} [options.log] progress messages
 * @param {() => Date} [options.clock]
 */
const noticeReplySources = (platforms) =>
  textReplySources(platforms).filter(
    ({ id }) => platforms[id].noticeContext && platforms[id].historyScan
  );

const unreadConversationSources = (platforms) =>
  choiceSources(platforms).filter(({ id }) => {
    const ui = platforms[id];
    return (
      ui.chatNavigation?.sameDocument &&
      ui.documents &&
      ui.historyScan &&
      ui.chatScan?.unreadFilter
    );
  });

/** Explicit ownership may prepare a slot. Ordinary unread scans use the existing view. */
const prepareUnreadList =
  (platforms, inList, slot) =>
  ({ source, signal, authenticate } = {}) => {
    if (
      !unreadConversationSources(platforms).some((entry) => entry.id === source)
    ) {
      throw codedError(
        'Unread conversation review is unavailable.',
        'unsupported-source'
      );
    }
    return inList(
      source,
      (_commander, _page, { sessionReused }) => ({
        source,
        slot,
        ready: true,
        ...(sessionReused ? { sessionReused } : {}),
      }),
      { signal, authenticate: source === 'hh' ? authenticate : undefined }
    );
  };

const senderCapabilities = (platforms) => ({
  choiceSources: () => choiceSources(platforms),
  textReplySources: () => textReplySources(platforms),
  noticeReplySources: () => noticeReplySources(platforms),
  unreadConversationSources: () => unreadConversationSources(platforms),
  unreadAnswerReplySources: () => unreadConversationSources(platforms),
  unreadNoticeReplySources: () =>
    unreadConversationSources(platforms).filter(({ id }) =>
      noticeReplySources(platforms).some((source) => source.id === id)
    ),
  answerWatchSources: () =>
    choiceSources(platforms).filter(({ id }) => platforms[id].documents),
});

const createBrowserTextSender =
  ({
    store,
    choices,
    sendManualText,
    uiFor,
    inChat,
    focusComposer,
    input,
    typingDelayMs,
    log,
    clock,
  }) =>
  async (draft = {}, dispatch = {}) => {
    const { source, chat, to, text, answer } = draft;
    if (source === 'x') {
      await refuseXPublicChat(store, draft);
    }
    if (answer?.strictOptions) {
      return choices.chooseAnswer(draft, dispatch);
    }
    const body = String(text ?? '');
    if (!body.trim()) {
      throw codedError(`${source}: message text is required`, 'bad-draft');
    }
    const platform = uiFor(source);
    if (source === 'hh' && platform.textReply && draft.automated !== true) {
      return sendManualText({ ...draft, text: body }, dispatch);
    }
    const consent = createBrowserSendConsent(store, draft, dispatch);
    const ui = requireTextUi(platform);
    const target = ui.target({ chat, to });
    await consent();
    await inChat(source, target, { beforeOpen: consent }, async (commander) => {
      const token = randomUUID();
      const verify = (operation, text = '') =>
        verifyBrowserComposer(commander, {
          operation,
          token,
          selector: ui.composer,
          text,
        });
      try {
        const composer = await focusComposer(source, ui, commander, () =>
          verify('begin')
        );
        await consent();
        const current = await verify('check');
        // fillTextArea reads .value; rich composers use native key events.
        if (input === 'fill' && !current.contentEditable) {
          await commander.fillTextArea({
            selector: composer,
            text: body,
            checkEmpty: true,
            simulateTyping: false,
          });
        } else {
          await typeLines(commander, body, typingDelayMs);
        }
        await pressSend(ui, commander, async () => {
          await consent();
          await verify('check', body);
        });
      } finally {
        await verify('release').catch(() => {
          log(`[browser:${source}] composer check cleanup unavailable`);
        });
      }
    });
    log(`[browser:${source}] sent to ${target}`);
    return {
      via: 'browser',
      source,
      chat: String(target),
      sentAt: clock().toISOString(),
    };
  };

export const createBrowserSender = ({
  openSession = null,
  platforms = WEB_UIS,
  typingDelayMs = 0,
  input,
  loginTimeoutMs = 20000,
  pollMs = 250,
  choiceReceiptMs = 10000,
  headless,
  store = null,
  slot = 'main',
  withOpenHhImport = null,
  profileDirFor = defaultProfileDir,
  resolveProfileDir = (source) => slotProfileDir(profileDirFor(source), slot),
  log = () => {},
  clock = () => new Date(),
} = {}) => {
  const open = async ({ source }) => {
    const policy = await resolveBrowserPolicy(store, {
      platform: source,
      useCase: 'messages',
      headless,
      slot,
    });
    return (openSession ?? openBrowserSession)({
      source,
      platform: source,
      useCase: 'messages',
      slot,
      headless: policy.headless,
      profileDir: await resolveProfileDir(source),
    });
  };
  const pool = createSessionPool({ open, log });

  const uiFor = browserUiFor(platforms);

  const waitFor = (commander, want, extra = {}) =>
    waitForAny(commander, want, {
      timeoutMs: loginTimeoutMs,
      pollMs,
      ...extra,
    });

  const { inChat, inList, inExisting } = createChatPages({
    pool,
    uiFor,
    waitFor,
    log,
    resolveProfileDir,
  });

  const focusComposer = composerFocus(waitFor);

  const actions = createBrowserActions({
    inChat: (source, chat, fn) => inChat(source, chat, {}, fn),
    inList,
    inExisting,
    withOpenHhImport: (work) => withOpenHhImport?.(slot, work),
    uiFor,
    waitFor,
    firstMatch,
    focusComposer,
    typeLines: (commander, text) => typeLines(commander, text, typingDelayMs),
    pressSend,
    clock,
  });
  const choices = createBrowserChoiceActions({
    store,
    inChat,
    queue: (source, work) => pool.queue(source, work),
    uiFor,
    receiptMs: choiceReceiptMs,
    pollMs,
  });
  const scans = createBrowserChatScans({ uiFor, inList, inChat, inExisting });
  const { sendManualText, ...texts } = createBrowserTextActions({
    store,
    uiFor,
    inChat,
    withOpenHhImport: (work) => withOpenHhImport?.(slot, work),
    receiptMs: choiceReceiptMs,
    pollMs,
  });

  return {
    platforms,
    ...actions,
    ...choices,
    ...scans,
    ...texts,
    ...senderCapabilities(platforms),

    prepareUnreadConversations: prepareUnreadList(platforms, inList, slot),

    /** Type and send one message in the network's web UI. */
    send: createBrowserTextSender({
      store,
      choices,
      sendManualText,
      uiFor,
      inChat,
      focusComposer,
      input,
      typingDelayMs,
      log,
      clock,
    }),

    /** Emit the "typing…" status: type a character and erase it. */
    async setTyping({ source, chat, to } = {}) {
      const ui = requireTextUi(uiFor(source), 'unsupported');
      await inChat(source, ui.target({ chat, to }), {}, async (commander) => {
        await focusComposer(source, ui, commander);
        await commander.typeText({ text: '.' });
        await commander.pressKey({ key: 'Backspace' });
      });
      return { via: 'browser', source, typing: true };
    },

    /** Read the visible history of a chat as message links. */
    async readRecent({ source, chat, to, browserUrl, limit = 20 } = {}) {
      const ui = uiFor(source);
      const target = ui.target({ chat, to });
      // A stable chat id (E.164 number / group JID), not the typed form
      // and not the page's title (R-Z9).
      const normalize = (value) => ui.normalizeChat?.(value) ?? null;
      const chatOf = (row) =>
        normalize(row.chat) ?? normalize(target) ?? String(target);
      const rows = await inChat(
        source,
        target,
        { browserUrl },
        (commander, page) =>
          readCurrentHistory(commander, page, ui, target, limit)
      );
      return (Array.isArray(rows) ? rows : [])
        .filter((row) => row?.service === true || row?.body)
        .map((row) => toBrowserMessageLink(source, chatOf(row), row));
    },

    /** Networks with an open page. */
    openSources: pool.sources,

    /** Close every page that was opened. */
    close: async () => {
      try {
        await scans.closeChatScans();
        await texts.closeTextReplies();
        await choices.closeAnswerWatches();
      } finally {
        await pool.closeAll();
      }
    },
  };
};

const annotate = (result, via, extra = {}) =>
  result !== null && typeof result === 'object' && !Array.isArray(result)
    ? { ...result, ...extra, via }
    : { result: result ?? null, ...extra, via };

// Maybe delivered: the caller records it as `unknown` and does not retry
// on its own (R-Z4).
const markUnknown = (error) => {
  if (error?.ambiguous === true) {
    error.outcome = 'unknown';
    error.code ??= 'send-unknown';
  }
  return error;
};

const isHhReadRefusal = (action, source, code) =>
  action === 'read' &&
  source === 'hh' &&
  [
    'read-unconfirmed',
    'history-changed',
    'browser-view-unavailable',
    'answer-chat-unverified',
    'unsupported-target',
  ].includes(code);

// What a failed web-UI send raises after the API failed with `apiError`.
const browserFailure = (error, apiError, draft, action) => {
  // "Not allowed to automate this" is the answer, not a pair of failures.
  if (
    error?.code === 'unsupported' ||
    error?.code === 'stopped' ||
    isHhReadRefusal(action, draft?.source, error?.code) ||
    isSendConsentRefusal(error)
  ) {
    return error;
  }
  // Maybe delivered by the web UI: told as such, never "failed" (R-Z4).
  if (!apiError || error?.ambiguous === true) {
    return markUnknown(error);
  }
  return new SendFallbackError(
    [apiError, error],
    `${draft?.source}: ${action === 'send' ? 'sending' : action} failed through the API (${apiError.message}) and the web UI (${error.message})`
  );
};

/**
 * API first, browser second.
 *
 * @param {object} options
 * @param {(draft: object) => Promise<any>} [options.apiSend]
 * @param {(draft: object) => Promise<any>} [options.browserSend]
 * @param {(error: Error) => boolean} [options.shouldFallback] default:
 *   every error except `safe-mode` and `bad-draft`
 * @param {Function} [options.log]
 * @param {string} [options.action] what is done (`send`, `edit`…), for
 *   the log and the error
 * @returns {(draft: object) => Promise<object>} result with `via`
 */
export const createFallbackSender =
  ({
    apiSend = null,
    browserSend = null,
    log = () => {},
    shouldFallback = defaultShouldFallback,
    action = 'send',
  } = {}) =>
  async (draft, dispatch) => {
    let apiError = null;
    if (typeof apiSend === 'function') {
      try {
        return annotate(await apiSend(draft, dispatch), 'api');
      } catch (error) {
        if (!shouldFallback(error) || typeof browserSend !== 'function') {
          throw markUnknown(error);
        }
        apiError = error;
        log(
          `[${action}:${draft?.source}] API failed (${error.message}); trying the web UI`
        );
      }
    }
    if (typeof browserSend !== 'function') {
      throw codedError(
        `${draft?.source}: no API or browser sender is configured`,
        'no-sender'
      );
    }
    try {
      const result = await browserSend(draft, dispatch);
      return annotate(
        result,
        'browser',
        apiError ? { apiError: apiError.message } : {}
      );
    } catch (error) {
      throw browserFailure(error, apiError, draft, action);
    }
  };

/**
 * Networks whose web app may only be driven for a send the user confirms:
 * WhatsApp's terms forbid automated and bulk use of Web, so an automated
 * draft (`automated: true`, set by `guardedSend` for everything the user
 * did not press Send on) is refused with `unsupported` (R-Z9).
 */
export const WEB_USER_CONFIRMED_ONLY = Object.freeze(['whatsapp']);

const refuseAutomatedWeb = (draft) => {
  if (
    draft?.automated === true &&
    WEB_USER_CONFIRMED_ONLY.includes(draft.source)
  ) {
    throw codedError(
      `${draft.source}: an automated send cannot go through the web app (its terms forbid automation); send it yourself, or connect the Business Cloud API`,
      'unsupported'
    );
  }
};

const browserReadMethods = (browser, browserFor) =>
  browser === false
    ? {}
    : {
        readChats: (params) => browserFor().readChats(params),
        scanChats: (params) => browserFor().scanChats(params),
        scanConversation: (params) => browserFor().scanConversation(params),
        scanUnreadConversations: (params) =>
          browserFor().scanUnreadConversations(params),
        readRecent: (params) => browserFor().readRecent(params),
        readAnswerChoices: (params) => browserFor().readAnswerChoices(params),
        prefillAnswer: (params) => browserFor().prefillAnswer(params),
        replyText: (params) => browserFor().replyText(params),
        choiceSources: () => browserFor().choiceSources?.() ?? [],
        textReplySources: () => browserFor().textReplySources?.() ?? [],
        noticeReplySources: () => browserFor().noticeReplySources?.() ?? [],
        unreadConversationSources: () =>
          browserFor().unreadConversationSources?.() ?? [],
        unreadNoticeReplySources: () =>
          browserFor().unreadNoticeReplySources?.() ?? [],
        unreadAnswerReplySources: () =>
          browserFor().unreadAnswerReplySources?.() ?? [],
        answerWatchSources: () => browserFor().answerWatchSources?.() ?? [],
        openAnswerWatch: (params) => browserFor().openAnswerWatch(params),
      };

const isHhWebDraft = (draft) =>
  draft.source === 'hh' &&
  isHhWebTarget(draft.chat ?? draft.contact ?? draft.to);

const checkBrowserSendOptions = (draft) => {
  const apiOnly = [
    'sticker',
    'replyTo',
    'replyQuote',
    'topic',
    'sendAs',
    'scheduleDate',
    'allowPaidStars',
    'silent',
    'effect',
    'noWebpage',
    'invertMedia',
    'previewUrl',
    'previewSize',
  ];
  if (apiOnly.some((key) => draft[key])) {
    throw codedError(
      'this message requires the network API to preserve its reply and send options',
      'unsupported-send-options'
    );
  }
};

/**
 * The sender automations and the chat composer use: the source adapter's
 * `live.post` first, the official web UI second. It also does every other
 * action on a message the same way (`perform`, ./message-actions.js).
 *
 * @param {object} [options]
 * @param {(source: string) => object} [options.getSource] adapter lookup;
 *   without it every draft goes through the browser
 * @param {object} [options.options] per-source `live.post` options
 * @param {(source: string) => Promise<object>} [options.optionsFor] the
 *   saved connection's options (token, ids) for a network
 * @param {object} [options.browser] a `createBrowserSender()` instance,
 *   or options for one (created lazily on the first fallback)
 * @param {object} [options.store] shared acknowledged automation consent
 * @param {Function} [options.log]
 * @returns {Function & {close: Function, perform: Function, supports: Function}}
 *   `(draft, { signal }?) => result`; cancellation is never stored in the draft
 */
export const createDefaultSender = ({
  getSource = null,
  options = {},
  optionsFor = async () => ({}),
  browser = {},
  store = browser?.store ?? null,
  log = () => {},
} = {}) => {
  let browserSender = typeof browser?.send === 'function' ? browser : null;
  const browserFor = () => {
    if (browser === false) {
      throw codedError(
        'Browser operations are unavailable on this server',
        'unsupported'
      );
    }
    browserSender ??= createBrowserSender({ log, store, ...browser });
    return browserSender;
  };
  const merged = async (source) => ({
    ...(await optionsFor(source)),
    ...(options[source] ?? {}),
  });
  const adapterSend = getSource
    ? async (draft, dispatch) => {
        const resolved = await merged(draft.source);
        await createBrowserSendConsent(store, draft, dispatch)();
        return createAdapterSender({
          getSource,
          options: {
            [draft.source]: sendConsentOptions(
              store,
              draft,
              resolved,
              dispatch
            ),
          },
        })(draft);
      }
    : null;
  const browserSend =
    browser === false
      ? null
      : async (draft, dispatch) => {
          // A definite API refusal may arrive after the owner withdrew consent.
          await createBrowserSendConsent(store, draft, dispatch)();
          refuseAutomatedWeb(draft);
          if (draft.source === 'hh' && !isHhWebDraft(draft)) {
            throw codedError(
              'This HeadHunter address is an API thread',
              'unsupported-target'
            );
          }
          checkBrowserSendOptions(draft);
          return browserFor().send(
            {
              source: draft.source,
              chat: draft.chat,
              to: draft.contact ?? draft.to,
              text: draft.text,
              ...(draft.automated === true ? { automated: true } : {}),
            },
            dispatch
          );
        };
  const sendText = createFallbackSender({
    apiSend: adapterSend,
    browserSend,
    log,
  });
  const sendHhWeb = createFallbackSender({ browserSend, log });
  const sendHhApi = createFallbackSender({ apiSend: adapterSend, log });
  const dispatchDraft = (draft, dispatch) => {
    if (draft.answer?.strictOptions) {
      refuseAutomatedWeb(draft);
      const chooser = browserFor();
      if (typeof chooser.chooseAnswer === 'function') {
        return createBrowserSendConsent(store, draft, dispatch)().then(() =>
          chooser.chooseAnswer(draft, dispatch)
        );
      }
      throw codedError(
        'This answer requires a verified option click; open the provider chat to select it',
        'answer-choice-required'
      );
    }
    if (isHhWebDraft(draft)) {
      return sendHhWeb(draft, dispatch);
    }
    if (draft.source === 'hh' && hhCommonChatId(draft.chat)) {
      return sendHhApi(draft, dispatch);
    }
    return sendText(draft, dispatch);
  };
  const send = (input, dispatch) => {
    const draft = { ...input };
    if (draft.source === 'x') {
      return refuseXPublicChat(store, {
        ...draft,
        to: draft.contact ?? draft.to,
      }).then(() => dispatchDraft(draft, dispatch));
    }
    return dispatchDraft(draft, dispatch);
  };
  const actions = createMessageActions({
    getSource,
    optionsFor: merged,
    browser: browserFor,
    ...(browser === false ? { platforms: {} } : {}),
    log,
  });
  return Object.assign(send, {
    perform: actions.perform,
    supports: actions.supports,
    ...browserReadMethods(browser, browserFor),
    close: async () => browserSender?.close(),
  });
};
