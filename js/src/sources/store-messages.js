import { putAll } from '../storage/universal.js';
import { importMessageVersions } from '../storage/message-version-id.js';
import { historicalMutation } from '../storage/mutation.js';
import { collectVkAttachments } from './vk-attachment-metadata.js';

const retainXDelivery = (message, before) => {
  if (
    before?.source !== 'x' ||
    before.chat !== message.chat ||
    before.outgoing !== true ||
    before.delivery !== 'sent'
  ) {
    return message;
  }
  const { automation, via } = before;
  return {
    ...message,
    ...(automation ? { automation } : {}),
    ...(via ? { via } : {}),
    outgoing: true,
    delivery: 'sent',
  };
};

const writeXMessages = async (store, messages, options) => {
  let ordinary = [];
  for (const message of messages) {
    if (
      message.outgoing === false ||
      !message.chat ||
      message.raw?.dm_conversation_id !== message.chat
    ) {
      ordinary.push(message);
      continue;
    }
    if (ordinary.length) {
      await putAll(store, ordinary, options);
      ordinary = [];
    }
    // Compare at write admission so a concurrent send receipt wins over a
    // history page that did not have the owner's message direction.
    await store.update(
      message.id,
      (before) => retainXDelivery(message, before),
      options
    );
  }
  if (ordinary.length) {
    await putAll(store, ordinary, options);
  }
  return messages.length;
};

export const putSourceMessageBatch = async (store, messages, options) => {
  if (
    !messages.some((message) => Object.hasOwn(message, importMessageVersions))
  ) {
    return putAll(store, messages, options);
  }
  const recordings = new Map();
  const links = messages.map(
    ({ [importMessageVersions]: recorded, ...link }) => {
      if (recorded) {
        recordings.set(link.id, recorded);
      }
      return link;
    }
  );
  if (typeof store[importMessageVersions] !== 'function') {
    throw new Error('HeadHunter recordings require message version storage');
  }
  const saved = await store[importMessageVersions](links, recordings, {
    ...options,
    [historicalMutation]: true,
  });
  return saved.length;
};

/** Keep collection writes ahead of pull cursors without changing message counts. */
export const storeSourceMessages = async (store, source, messages, options) => {
  const count =
    source === 'x' && typeof store.update === 'function'
      ? await writeXMessages(store, messages, options)
      : await putSourceMessageBatch(store, messages, options);
  if (source === 'vk') {
    await collectVkAttachments(store, messages);
  }
  return count;
};

export const storeSourceLink = async (store, link) => {
  const saved = await store.put(link);
  if (link.source === 'vk') {
    await collectVkAttachments(store, [link]);
  }
  return saved;
};
