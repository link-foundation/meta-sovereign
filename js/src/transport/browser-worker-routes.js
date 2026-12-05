export const BROWSER_ANSWER_PATH = '/api/automations/answers/browser';
export const isBrowserWorkerKey = (value) =>
  typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);

export const BROWSER_ANSWER_ACTIONS = Object.freeze({
  inspect: 'inspect',
  'unread-start': 'unreadStart',
  'unread-status': 'unreadStatus',
  'unread-skip': 'unreadSkip',
  'unread-stop': 'unreadStop',
  prefill: 'prefill',
  select: 'select',
  'reply-text': 'replyText',
  status: 'status',
  'watch-start': 'watchStart',
  'watch-status': 'watchStatus',
  'watch-stop': 'watchStop',
});

export const browserAnswerAction = (path) => {
  const prefix = `${BROWSER_ANSWER_PATH}/`;
  if (!path.startsWith(prefix)) {
    return null;
  }
  const operation = path.slice(prefix.length);
  return Object.hasOwn(BROWSER_ANSWER_ACTIONS, operation)
    ? BROWSER_ANSWER_ACTIONS[operation]
    : null;
};
