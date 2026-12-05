import React, { useEffect, useRef, useState } from 'react';
import { deviceCopy } from './archive-device-copy-browser.js';
import { debugBrowser } from './client-log.js';
import { useT } from './i18n.js';
import { ConfirmDialog } from './settings-confirm.js';
import { bytesText } from './settings-storage.js';

const el = React.createElement;
const fileName = (file) => file.name || file.path.split('/').pop();

const download = (blob, name) => {
  const url = globalThis.URL.createObjectURL(
    blob.slice(0, blob.size, 'application/octet-stream')
  );
  const anchor = globalThis.document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  globalThis.setTimeout(() => globalThis.URL.revokeObjectURL(url), 60_000);
};

const DeviceFile = ({ file, pending, onDownload, onRemove }) => {
  const t = useT();
  const name = fileName(file);
  return el('li', { className: 'storage-row device-file' }, [
    el('span', { key: 'name', className: 'storage-name', title: name }, name),
    Number.isSafeInteger(file.size)
      ? el('span', { key: 'size', className: 'meta' }, bytesText(file.size))
      : null,
    el(
      'button',
      {
        key: 'download',
        type: 'button',
        disabled: pending,
        'aria-label': `${t('deviceFiles.download')} · ${name}`,
        onClick: onDownload,
      },
      t('deviceFiles.download')
    ),
    el(
      'button',
      {
        key: 'remove',
        type: 'button',
        disabled: pending,
        'aria-label': `${t('deviceFiles.remove')} · ${name}`,
        onClick: onRemove,
      },
      t('deviceFiles.remove')
    ),
  ]);
};

const FilePages = ({ previous, next, pending, onPrevious, onNext }) => {
  const t = useT();
  if (!previous && !next) {
    return null;
  }
  return el('div', { className: 'row' }, [
    el(
      'button',
      {
        key: 'back',
        type: 'button',
        disabled: pending || !previous,
        onClick: onPrevious,
      },
      t('deviceFiles.previous')
    ),
    el(
      'button',
      {
        key: 'next',
        type: 'button',
        disabled: pending || !next,
        onClick: onNext,
      },
      t('deviceFiles.next')
    ),
  ]);
};

const Library = () => {
  const t = useT();
  const [history, setHistory] = useState([null]);
  const cursor = history.at(-1);
  const [page, setPage] = useState(null);
  const [refresh, setRefresh] = useState(0);
  const [listFailed, setListFailed] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);
  const [asking, setAsking] = useState(null);
  const active = useRef(null);

  useEffect(() => {
    const lifetime = new globalThis.AbortController();
    active.current = lifetime;
    return () => lifetime.abort();
  }, []);

  useEffect(() => {
    const controller = new globalThis.AbortController();
    setPage(null);
    setListFailed(false);
    deviceCopy
      .list(cursor)
      .then((result) => {
        if (!controller.signal.aborted) {
          setPage(result);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          debugBrowser('archive-device-list-failed', { error: error?.name });
          setListFailed(true);
        }
      });
    return () => controller.abort();
  }, [cursor, refresh]);

  const update = async (file, remove = false) => {
    const { signal } = active.current;
    setPending(true);
    setFailed(false);
    try {
      if (remove) {
        await deviceCopy.removeSaved(file.path);
        if (!signal.aborted) {
          setRefresh((value) => value + 1);
        }
      } else {
        const blob = await deviceCopy.openSaved(file.path);
        if (!signal.aborted) {
          if (!blob) {
            setRefresh((value) => value + 1);
            throw new Error('device-copy-missing');
          }
          download(blob, fileName(file));
        }
      }
    } catch (error) {
      if (!signal.aborted) {
        debugBrowser('archive-device-library-update-failed', {
          error: error?.name,
          remove,
        });
        setFailed(true);
      }
    } finally {
      if (!signal.aborted) {
        setPending(false);
      }
    }
  };

  return el(
    'div',
    { className: 'storage-panel', 'data-archive-device-library': '' },
    [
      el('p', { key: 'hint', className: 'meta' }, t('deviceFiles.hint')),
      listFailed
        ? el('div', { key: 'retry' }, [
            el(
              'p',
              { key: 'error', role: 'alert' },
              t('deviceFiles.readFailed')
            ),
            el(
              'button',
              {
                key: 'button',
                type: 'button',
                onClick: () => setRefresh((v) => v + 1),
              },
              t('error.retry')
            ),
          ])
        : null,
      !page && !listFailed
        ? el('p', { key: 'loading', role: 'status' }, t('common.loading'))
        : null,
      page?.files.length === 0
        ? el('p', { key: 'empty', role: 'status' }, t('deviceFiles.empty'))
        : null,
      page?.files.length
        ? el(
            'ul',
            { key: 'files', className: 'storage-kinds' },
            page.files.map((file) =>
              el(DeviceFile, {
                key: file.path,
                file,
                pending,
                onDownload: () => update(file),
                onRemove: () => setAsking(file),
              })
            )
          )
        : null,
      el(FilePages, {
        key: 'navigation',
        previous: history.length > 1,
        next: page?.next,
        pending,
        onPrevious: () => setHistory((previous) => previous.slice(0, -1)),
        onNext: () => setHistory((previous) => [...previous, page.next]),
      }),
      failed
        ? el(
            'p',
            { key: 'failed', role: 'alert' },
            t('chat.archive.deviceCopyFailed')
          )
        : null,
      asking
        ? el(ConfirmDialog, {
            key: 'confirm',
            name: 'remove-device-file',
            title: t('deviceFiles.remove'),
            text: t('deviceFiles.removeAsk', { name: fileName(asking) }),
            yes: t('deviceFiles.remove'),
            onYes: () => {
              const file = asking;
              setAsking(null);
              update(file, true);
            },
            onNo: () => setAsking(null),
          })
        : null,
    ]
  );
};

export const ArchiveDeviceSettings = () => {
  const t = useT();
  const [open, setOpen] = useState(false);
  if (!deviceCopy) {
    return null;
  }
  return el(
    'section',
    {
      className: 'card storage-settings',
      'aria-labelledby': 'device-files-title',
    },
    [
      el(
        'h3',
        { key: 'title', id: 'device-files-title' },
        t('deviceFiles.title')
      ),
      el(
        'button',
        {
          key: 'open',
          type: 'button',
          'aria-expanded': open,
          'data-action': 'device-files-open',
          onClick: () => setOpen(!open),
        },
        t('deviceFiles.manage')
      ),
      open ? el(Library, { key: 'library' }) : null,
    ]
  );
};
