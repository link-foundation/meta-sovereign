import { httpMessageTarget } from '../message-link-targets.js';

const invalid = () => {
  throw Object.assign(
    new Error('Telegram button destinations are unverified.'),
    {
      code: 'question-links-invalid',
    }
  );
};

export const telegramUrlTarget = (value) => {
  // Telegram URL buttons also support the literal tg:// form.
  if (
    typeof value === 'string' &&
    value.length <= 2000 &&
    /^tg:\/\/[a-z\d_]+(?:[/?#][^\s\\]*)?$/iu.test(value) &&
    ![...value].some((character) => character < ' ' || character === '\x7F')
  ) {
    return value;
  }
  return httpMessageTarget(value);
};

const botActions = [
  'url',
  'login_url',
  'web_app',
  'callback_data',
  'switch_inline_query',
  'switch_inline_query_current_chat',
  'switch_inline_query_chosen_chat',
  'copy_text',
  'callback_game',
  'pay',
  'request_contact',
  'request_location',
  'request_poll',
  'request_users',
  'request_chat',
  'request_managed_bot',
];

const botTarget = (button, inline) => {
  if (typeof button.text !== 'string') {
    invalid();
  }
  const actions = botActions.filter((field) => Object.hasOwn(button, field));
  if (actions.length > 1 || (inline && actions.length !== 1)) {
    invalid();
  }
  switch (actions[0]) {
    case 'url':
      return telegramUrlTarget(button.url);
    case 'login_url':
      return httpMessageTarget(button.login_url?.url);
    case 'web_app':
      return httpMessageTarget(button.web_app?.url);
  }
};

const mtprotoUrlTypes = new Set([
  'KeyboardButtonUrl',
  'KeyboardButtonUrlAuth',
  'InputKeyboardButtonUrlAuth',
  'KeyboardButtonWebView',
  'KeyboardButtonSimpleWebView',
  'InlineButtonTypeUrl',
  'InlineButtonTypeUrlAuth',
  'InputInlineButtonTypeUrlAuth',
  'InlineButtonTypeWebView',
  'ButtonTypeSimpleWebView',
]);

const mtprotoTarget = (button) => {
  const nested = ['KeyboardButton', 'KeyboardInlineButton'].includes(
    button.className
  );
  const type = nested && button.type !== undefined ? button.type : button;
  if (
    typeof button.text !== 'string' ||
    typeof type?.className !== 'string' ||
    (type !== button && Object.hasOwn(button, 'url'))
  ) {
    invalid();
  }
  if (mtprotoUrlTypes.has(type.className)) {
    return telegramUrlTarget(type.url);
  }
  if (Object.hasOwn(type, 'url') || type.className === 'KeyboardInlineButton') {
    invalid();
  }
};

const archiveUrlTypes = new Set(['url', 'auth', 'web_view', 'simple_web_view']);
const archiveOpaqueTypes = new Set([
  'default',
  'callback',
  'callback_with_password',
  'request_phone',
  'request_location',
  'request_poll',
  'request_peer',
  'switch_inline',
  'switch_inline_same',
  'game',
  'buy',
  'user_profile',
  'copy_text',
  'disabled',
]);

const archiveTarget = (button) => {
  if (archiveUrlTypes.has(button.type)) {
    return telegramUrlTarget(button.data);
  }
  if (!archiveOpaqueTypes.has(button.type) || Object.hasOwn(button, 'url')) {
    invalid();
  }
};

const isButton = (value) =>
  value && typeof value === 'object' && !Array.isArray(value);

const keyboardTargets = (
  rows,
  unwrapRow,
  getTarget,
  { plainText = false } = {}
) => {
  if (!Array.isArray(rows) || rows.length > 128) {
    invalid();
  }
  const links = [];
  let count = 0;
  for (const row of rows) {
    const buttons = unwrapRow(row);
    if (
      !Array.isArray(buttons) ||
      !buttons.length ||
      (count += buttons.length) > 128
    ) {
      invalid();
    }
    for (const button of buttons) {
      if (plainText && typeof button === 'string') {
        continue;
      }
      if (!isButton(button)) {
        invalid();
      }
      const link = getTarget(button);
      if (link !== undefined) {
        links.push(link);
      }
    }
  }
  return links;
};

const jsonRow = (row) => row;

const botMarkupTargets = (markup) => {
  if (!markup || typeof markup !== 'object' || Array.isArray(markup)) {
    invalid();
  }
  const inline = Object.hasOwn(markup, 'inline_keyboard');
  const regular = Object.hasOwn(markup, 'keyboard');
  if (inline && regular) {
    invalid();
  }
  if (inline || regular) {
    return keyboardTargets(
      inline ? markup.inline_keyboard : markup.keyboard,
      jsonRow,
      (button) => botTarget(button, inline),
      { plainText: regular }
    );
  }
  if (markup.remove_keyboard !== true && markup.force_reply !== true) {
    invalid();
  }
};

const mtprotoMarkupTargets = (markup) => {
  if (
    ['ReplyKeyboardHide', 'ReplyKeyboardForceReply'].includes(markup?.className)
  ) {
    return undefined;
  }
  if (
    !['ReplyInlineMarkup', 'ReplyKeyboardMarkup'].includes(markup?.className)
  ) {
    invalid();
  }
  return keyboardTargets(markup.rows, (row) => row?.buttons, mtprotoTarget);
};

/** Read destination text without invoking buttons or interpreting opaque actions. */
export const telegramButtonTargets = (raw) => {
  const formats = ['reply_markup', 'replyMarkup', 'inline_bot_buttons'].filter(
    (field) => raw[field] !== undefined
  );
  if (formats.length > 1) {
    invalid();
  }
  switch (formats[0]) {
    case 'reply_markup':
      return botMarkupTargets(raw.reply_markup);
    case 'replyMarkup':
      return mtprotoMarkupTargets(raw.replyMarkup);
    case 'inline_bot_buttons':
      return keyboardTargets(raw.inline_bot_buttons, jsonRow, archiveTarget);
  }
};
