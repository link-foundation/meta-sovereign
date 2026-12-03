const origins = ['https://hh.ru', 'https://www.hh.ru', 'https://chatik.hh.ru'];
const invalid = () =>
  Object.assign(
    new Error('HH requires an explicit numeric web-chat reference'),
    {
      code: 'unsupported-target',
      fallback: false,
    }
  );

export const isHhWebTarget = (value) =>
  typeof value === 'string' && /^web:\d{1,30}$/u.test(value);

// Common Chat prefixes the native numeric ID. Official API IDs remain distinct.
export const hhWebChatKey = (chat) =>
  isHhWebTarget(chat) ? chat.slice(4) : chat;

/** API chat UUIDs and negotiation IDs are not web-chat associations. */
export const hhWebChatId = (value) => {
  const text = String(value ?? '').trim();
  if (isHhWebTarget(text)) {
    return hhWebChatKey(text);
  }
  if (/^\d{1,30}$/u.test(text)) {
    return text;
  }
  try {
    const url = new URL(text);
    const match = /^\/chat\/(\d{1,30})\/?$/u.exec(url.pathname);
    if (
      origins.includes(url.origin) &&
      !url.username &&
      !url.password &&
      match
    ) {
      return match[1];
    }
  } catch {
    // A non-URL identifier still needs a verified web association.
  }
  throw invalid();
};

export const hhWebChatUrl = (target, { browserUrl } = {}) => {
  const chat = hhWebChatId(target);
  if (!browserUrl) {
    return `https://hh.ru/chat/${chat}`;
  }
  try {
    const url = new URL(browserUrl);
    if (
      origins.slice(0, 2).includes(url.origin) &&
      !url.username &&
      !url.password
    ) {
      const route = /^\/chat\/(\d+)\/?$/u.exec(url.pathname);
      if (!route || route[1] === chat) {
        return url.href;
      }
    }
  } catch {
    // Invalid application pages must never open a different host or chat.
  }
  throw invalid();
};

/** Public HH DOM contract; selectors remain overrideable like other providers. */
export const HH_WEB_UI = {
  id: 'hh',
  name: 'HeadHunter',
  loginUrl: 'https://hh.ru/account/login',
  listUrl: 'https://hh.ru/chat',
  chatUrl: hhWebChatUrl,
  target: ({ chat, to }) => hhWebChatId(chat ?? to),
  loggedIn:
    '[data-qa^="chatik-chat-message-"], textarea[data-qa="text-input"], iframe[src^="https://chatik.hh.ru/"], [data-qa="mainmenu_applicantProfile"]',
  loggedOut: '[data-qa="account-login-submit"], form[action*="account/login"]',
  composer: 'textarea[data-qa="text-input"]',
  location: { origins, pathPattern: '^/chat/(\\d{1,30})/?$' },
  documents: { ownerOrigins: origins, ancestorOrigins: origins, maxFrames: 32 },
  paneIdentity: {
    fields: [
      '[data-qa="participant-info-title"]',
      '[data-qa="chatik-header-sub-header"]',
      '[data-qa="chatik-header-sub-header"] a[href*="/vacancy/"]',
    ],
  },
  chatScan: {
    pathPattern: '^/chat/?$',
    unreadFilter: {
      control:
        'label:has(input[data-qa="chatik-checkbox-only-unread"]) input[type="checkbox"]:not([data-qa])',
      fallback: 'input[data-qa="chatik-checkbox-only-unread"]',
    },
  },
  historyScan: { startAtService: true },
  chatNavigation: { sameDocument: true },
  noticeContext: {
    company: '[data-qa="participant-info-title"]',
    vacancy: '[data-qa="chatik-header-sub-header"]',
    link: '[data-qa="chatik-header-sub-header"] a[href*="/vacancy/"]',
  },
  textReply: {
    send: 'button[data-qa*="send"]',
    closedText:
      'работодатель отключил переписку(?: по данной вакансии)?|переписка будет доступна после приглашения(?: работодателя)?|(?:chat|conversation) (?:is |has been )?closed|(?:messaging|correspondence) (?:is |has been )?disabled|the employer (?:has )?(?:disabled|turned off|closed) (?:the )?(?:chat|messaging|conversation)',
  },
  choices: {
    group:
      '[class*="buttons-wrapper"], [class*="reply-options"], [data-qa*="answer-options"], [data-qa*="question-options"]',
    attachedButtons: true,
    genericGroup:
      '[class*="buttons-wrapper"]:not([class*="reply-options"]):not([data-qa*="answer-options"]):not([data-qa*="question-options"])',
    genericPattern:
      '^(?:здравствуйте|какая схема оплаты|где находится место работы|можно без опыта|какой график работы|могу работать в гибком графике|у меня есть профильный опыт|hello|नमस्ते|你好)[.!?]*$',
    button: 'button, [role="button"], [role="option"]',
  },
  messages: {
    item: '[data-qa^="chatik-chat-message-"]',
    idAttribute: 'data-qa',
    idPattern: '^chatik-chat-message-(\\d+)$',
    body: '[data-qa="chat-bubble-text"]',
    outgoing:
      '[data-qa^="status-icon"], [data-qa^="chat-bubble-icon"]:not([data-qa="chat-bubble-icon-hidden"]), [class*="message_my"], [class*="chat-bubble_outgoing"]',
    delivery: {
      pending:
        '[data-qa="status-icon-pending"], [data-qa="status-icon-sending"]',
      failed: '[data-qa="status-icon-failed"], [data-qa="status-icon-error"]',
      sent: '[data-qa="status-icon-sent"]',
      delivered: '[data-qa="status-icon-delivered"]',
      read: '[data-qa="status-icon-read"]',
    },
    timestampAttribute: 'data-time',
    serviceTitle:
      '[data-qa="chat-bubble-title"], [data-qa="chat-bubble-author-name"]',
    serviceTitlePattern:
      '^(?:отклик на вакансию|vacancy application|(?:application for|response to) (?:the|a) vacancy|bewerbung)$',
  },
  chats: {
    item: '[data-qa^="chatik-open-chat-"], a[href^="/chat/"]',
    idAttribute: 'data-qa',
    idPattern: '^chatik-open-chat-(\\d{1,30})$',
    requireId: true,
    uniqueIds: true,
    link: 'a[href^="/chat/"]',
    linkPattern: '^/chat/(\\d{1,30})(?:[/?#]|$)',
    title: '[data-qa="chat-cell-title"], [data-qa="chat-title"]',
    preview: '[class*="last-message-color_"], [data-qa="chat-last-message"]',
    lastOutgoing: '[data-qa^="status-icon"]',
    unread:
      '[data-qa="chat-unread-count"], [data-qa*="badge"], [data-qa*="counter"]',
  },
  actions: {},
};
