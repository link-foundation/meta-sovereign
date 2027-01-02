import { chatHash } from './app-route.js';

// A discussion is a separate message. Never carry over the source's
// reply, topic, send-as identity, draft or attachment state.
export const discussionTargets = (all, source) =>
  all.filter(
    (chat) =>
      chat.key !== source.key &&
      chat.personal &&
      !chat.bot &&
      !chat.deletedAccount &&
      !chat.xPublicThread &&
      !chat.hhRecordingOnly
  );

export const discussionText = (question, reference, excerpt) =>
  [question.trim(), reference, excerpt && excerpt.replace(/^/gm, '> ')]
    .filter(Boolean)
    .join('\n\n');

export const discussionContext = (source, messages) => {
  const last = messages.at(-1);
  return {
    reference: `${source.name} · ${chatHash(source)}`,
    excerpt:
      last &&
      !last.hidden &&
      !last.pending &&
      !last.deleted &&
      typeof last.body === 'string'
        ? last.body.trim().slice(0, 500)
        : '',
  };
};

export const discussionItem = (recipient, text, clientId) => ({
  clientId,
  key: recipient.key,
  source: recipient.source,
  chat: recipient.chat,
  text,
  at: new Date().toISOString(),
  status: 'queued',
  attempts: 0,
  noWebpage: true,
  ...(recipient.hhBrowserMessage === undefined
    ? {}
    : { hhBrowserMessage: recipient.hhBrowserMessage }),
});
