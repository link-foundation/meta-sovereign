import { codedError } from './http.js';

export const isXPublicChat = (chat) =>
  typeof chat === 'string' && /^(?:post|wall):/u.test(chat);

export const publicXChatError = () =>
  Object.assign(
    codedError(
      'X public threads cannot receive direct messages',
      'unsupported-chat'
    ),
    { fallback: false }
  );

export const isLegacyXPublicMessage = (link, chat) =>
  link.source === 'x' &&
  link.id.startsWith('msg:x:') &&
  link.chat === chat &&
  String(link.raw?.conversation_id ?? '') === chat &&
  !link.raw?.dm_conversation_id &&
  !link.raw?.message_create &&
  link.raw?.event_type !== 'MessageCreate';

export const refuseXPublicChat = async (store, { chat, to }) => {
  const target = String(chat ?? to ?? '');
  if (isXPublicChat(target)) {
    throw publicXChatError();
  }
  if (!store || !/^\d+$/u.test(target)) {
    return;
  }
  // Live mentions used bare conversation IDs before public threads were
  // namespaced. Their original provider record distinguishes them from DMs.
  const legacyPosts = await store.query((link) =>
    isLegacyXPublicMessage(link, target)
  );
  if (legacyPosts.length > 0) {
    throw publicXChatError();
  }
};
