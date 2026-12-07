import React, { useEffect, useRef, useState } from 'react';
import { deviceCopy } from './archive-device-copy-browser.js';
import { useEsc } from './chat-invite.js';
import { useT } from './i18n.js';
import { attachmentMedia } from './message-parts.js';

const el = React.createElement;

const selectedArchiveFiles = (messages) => {
  const files = new Map();
  if (deviceCopy) {
    for (const message of messages) {
      if (message.pending || message.deleted) {
        continue;
      }
      const media = attachmentMedia(message.attachments, message.source);
      if (media?.kind === 'archive') {
        for (const item of media.items) {
          if (deviceCopy.supports(item) && !files.has(item.path)) {
            files.set(item.path, item);
          }
        }
      }
    }
  }
  return [...files.values()];
};

const KeepSelectedFiles = ({ items, api, onClose }) => {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const active = useRef(null);
  useEsc(onClose);
  useEffect(() => () => active.current?.abort(), []);

  const keep = async () => {
    if (active.current) {
      return;
    }
    const operation = new globalThis.AbortController();
    active.current = operation;
    setBusy(true);
    try {
      const result = await deviceCopy.saveSelection(
        items,
        (path) => api.archiveMediaUrl(path),
        operation.signal
      );
      if (!operation.signal.aborted) {
        setReceipt(result);
      }
    } catch (error) {
      if (!operation.signal.aborted) {
        setReceipt({ error: error?.code ?? 'failed' });
      }
    } finally {
      active.current = null;
      if (!operation.signal.aborted) {
        setBusy(false);
      }
    }
  };

  const title = t('chat.archive.keepSelected');
  const notice = receipt
    ? receipt.error === 'selection-size'
      ? t('chat.archive.keepSelectedLimit')
      : receipt.error
        ? t('chat.archive.deviceCopyFailed')
        : t('chat.archive.keepSelectedResult', receipt)
    : busy
      ? t('chat.archive.keepSelectedProgress')
      : t('chat.archive.keepSelectedDescription', { count: items.length });
  return el(
    'div',
    {
      className: 'delete-dialog-overlay',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': title,
      'data-dialog': 'keep-selected-files',
    },
    el('div', { className: 'delete-dialog' }, [
      el('h3', { key: 'title' }, title),
      el('p', { key: 'notice', role: 'status' }, notice),
      el('div', { key: 'actions', className: 'delete-dialog-btns' }, [
        el(
          'button',
          { key: 'close', type: 'button', onClick: onClose },
          t(receipt ? 'chat.archive.keepSelectedDone' : 'common.cancel')
        ),
        receipt
          ? null
          : el(
              'button',
              {
                key: 'keep',
                type: 'button',
                className: 'primary',
                disabled: busy,
                onClick: keep,
              },
              title
            ),
      ]),
    ])
  );
};

export const useSelectedDeviceFiles = ({ api, chat }) => {
  const [keeping, setKeeping] = useState(null);
  useEffect(() => setKeeping(null), [chat]);
  return {
    top(messages) {
      const files = selectedArchiveFiles(messages);
      return {
        fileCount: files.length,
        onKeepFiles: () => setKeeping({ chat, items: files }),
      };
    },
    dialog:
      keeping && keeping.chat === chat
        ? el(KeepSelectedFiles, {
            key: chat,
            items: keeping.items,
            api,
            onClose: () => setKeeping(null),
          })
        : null,
  };
};
