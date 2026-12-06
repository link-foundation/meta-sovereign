import React, { useCallback, useEffect, useRef, useState } from 'react';
import { deviceCopy } from './archive-device-copy-browser.js';
import { debugBrowser } from './client-log.js';
import { downloadDeviceFile } from './device-file-download.js';
import { useT } from './i18n.js';
import { ConfirmDialog } from './settings-confirm.js';
import { useRestoreArchiveToServer } from './settings-archive-restore.js';
import { useArchivePlacement } from './settings-archive-placement.js';
import { bytesText } from './settings-storage.js';

const el = React.createElement;
const fileName = (file) => file.name || file.path.split('/').pop();

const DeviceFile = ({
  file,
  selected,
  pending,
  onSelect,
  onDownload,
  onExport,
  onRemove,
}) => {
  const t = useT();
  const name = fileName(file);
  return el('li', { className: 'storage-row device-file' }, [
    el('label', { key: 'name', className: 'storage-name', title: name }, [
      el('input', {
        key: 'select',
        type: 'checkbox',
        checked: selected,
        disabled: pending,
        onChange: () => onSelect(file.path),
        'aria-label': t('deviceFiles.select', { name }),
      }),
      el('span', { key: 'text' }, name),
    ]),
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
        key: 'export',
        type: 'button',
        disabled: pending,
        'aria-label': `${t('deviceFiles.export')} · ${name}`,
        onClick: onExport,
      },
      t('deviceFiles.export')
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

const useLibrary = () => {
  const [history, setHistory] = useState([null]);
  const cursor = history.at(-1);
  const [page, setPage] = useState(null);
  const [refresh, setRefresh] = useState(0);
  const [listFailed, setListFailed] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);
  const [asking, setAsking] = useState(null);
  const [receipt, setReceipt] = useState(null);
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

  const refreshList = useCallback(() => setRefresh((value) => value + 1), []);
  const update = async (action, operation) => {
    const { signal } = active.current;
    setPending(true);
    setFailed(false);
    setReceipt(null);
    try {
      await operation(signal);
    } catch (error) {
      if (!signal.aborted) {
        debugBrowser('archive-device-library-update-failed', {
          error: error?.name,
          action,
        });
        if (error?.code === 'bundle-size') {
          setFailed('bundleSize');
        } else {
          setFailed(
            action === 'import' || action === 'export' ? 'transferFailed' : true
          );
        }
      }
    } finally {
      if (!signal.aborted) {
        setPending(false);
      }
    }
  };
  const downloadFile = (file, transfer = false) =>
    update(transfer ? 'export' : 'download', async (signal) => {
      const blob = transfer
        ? await deviceCopy.exportTransfer(file)
        : await deviceCopy.openSaved(file.path);
      if (signal.aborted) {
        return;
      }
      if (!blob) {
        refreshList();
        throw new Error('device-copy-missing');
      }
      await downloadDeviceFile(
        blob,
        `${fileName(file)}${transfer ? '.ms-attachment' : ''}`,
        signal
      );
    });
  const exportFiles = (files) =>
    update('export', async (signal) => {
      const bundle = await deviceCopy.exportTransfers(files, signal);
      if (!signal.aborted) {
        await downloadDeviceFile(
          bundle,
          'meta-sovereign.ms-attachments',
          signal
        );
      }
    });

  const importFiles = (event) => {
    const input = event.currentTarget;
    const files = Array.from(input.files);
    input.value = '';
    if (files.length) {
      update('import', async (signal) => {
        const result = await deviceCopy.importTransfers(files, signal);
        if (!signal.aborted) {
          if (result.saved) {
            setHistory([null]);
            refreshList();
          }
          setReceipt(result);
        }
      });
    }
  };
  return {
    page,
    listFailed,
    failed,
    pending,
    asking,
    setAsking,
    receipt,
    downloadFile,
    exportFiles,
    importFiles,
    refreshList,
    previous: history.length > 1,
    onPrevious: () => setHistory((previous) => previous.slice(0, -1)),
    onNext: () => setHistory((previous) => [...previous, page.next]),
    removeFile: (file) =>
      update('remove', async (signal) => {
        await deviceCopy.removeSaved(file.path);
        if (!signal.aborted) {
          refreshList();
        }
      }),
  };
};

const TransferReceipt = ({ receipt }) => {
  const t = useT();
  const { saved, failed } = receipt;
  const failedNames = failed.filter(Boolean);
  return el(React.Fragment, null, [
    saved
      ? el(
          'p',
          { key: 'saved', role: 'status' },
          t(saved === 1 ? 'deviceFiles.restored' : 'deviceFiles.restoredMany', {
            count: saved,
          })
        )
      : null,
    failed.length
      ? el(
          'p',
          { key: 'failed', role: 'alert' },
          t(
            failed.length === 1
              ? 'deviceFiles.transferFailed'
              : 'deviceFiles.transferFailedMany',
            { count: failed.length }
          )
        )
      : null,
    failedNames.length
      ? el(
          'ul',
          {
            key: 'files',
            className: 'device-transfer-rejected',
            'aria-label': t('deviceFiles.rejectedFiles'),
          },
          failedNames.map((name, index) => el('li', { key: index }, name))
        )
      : null,
  ]);
};

const DeviceFileSelection = ({
  files,
  next,
  previous,
  pending,
  onNext,
  onPrevious,
  exportFiles,
  restoreFiles,
  downloadFile,
  onRemove,
}) => {
  const t = useT();
  const [selected, setSelected] = useState(() => new Set());
  const chosen = files.filter(({ path }) => selected.has(path));
  const allChosen = files.length > 0 && chosen.length === files.length;
  const select = (path) =>
    setSelected((previous) => {
      const updated = new Set(previous);
      if (updated.has(path)) {
        updated.delete(path);
      } else {
        updated.add(path);
      }
      return updated;
    });
  const changePage = (navigate) => {
    setSelected(new Set());
    navigate();
  };
  return el(React.Fragment, null, [
    files.length
      ? el('div', { key: 'selection', className: 'row' }, [
          el(
            'button',
            {
              key: 'select',
              type: 'button',
              disabled: pending,
              onClick: () =>
                setSelected(
                  new Set(allChosen ? [] : files.map(({ path }) => path))
                ),
            },
            t(
              allChosen
                ? 'deviceFiles.clearSelection'
                : 'deviceFiles.selectPage'
            )
          ),
          el(
            'button',
            {
              key: 'export',
              type: 'button',
              disabled: pending || !chosen.length,
              onClick: () => exportFiles(chosen),
            },
            t('deviceFiles.exportSelected')
          ),
          restoreFiles
            ? el(
                'button',
                {
                  key: 'restore',
                  type: 'button',
                  disabled: pending || !chosen.length,
                  onClick: () => restoreFiles(chosen),
                },
                t('deviceFiles.copyToServer')
              )
            : null,
        ])
      : null,
    files.length
      ? el(
          'ul',
          { key: 'files', className: 'storage-kinds' },
          files.map((file) =>
            el(DeviceFile, {
              key: file.path,
              file,
              selected: selected.has(file.path),
              pending,
              onSelect: select,
              onDownload: () => downloadFile(file),
              onExport: () => downloadFile(file, true),
              onRemove: () => onRemove(file),
            })
          )
        )
      : null,
    el(FilePages, {
      key: 'navigation',
      previous,
      next,
      pending,
      onPrevious: () => changePage(onPrevious),
      onNext: () => changePage(onNext),
    }),
  ]);
};

const Library = ({ api }) => {
  const t = useT();
  const transferInput = useRef(null);
  const server = useRestoreArchiveToServer(api);
  const {
    page,
    listFailed,
    failed,
    pending: devicePending,
    asking,
    setAsking,
    receipt,
    downloadFile,
    exportFiles,
    importFiles,
    refreshList,
    previous,
    onPrevious,
    onNext,
    removeFile,
  } = useLibrary();
  const placement = useArchivePlacement(api, refreshList);
  const pending = [devicePending, server.pending, placement.pending].some(
    Boolean
  );
  return el(
    'div',
    { className: 'storage-panel', 'data-archive-device-library': '' },
    [
      el('p', { key: 'hint', className: 'meta' }, t('deviceFiles.hint')),
      el('input', {
        key: 'transfer-input',
        ref: transferInput,
        type: 'file',
        accept: '.ms-attachment,.ms-attachments',
        multiple: true,
        hidden: true,
        onChange: importFiles,
      }),
      el(
        'button',
        {
          key: 'import',
          type: 'button',
          disabled: pending,
          onClick: () => transferInput.current.click(),
        },
        t('deviceFiles.import')
      ),
      receipt ? el(TransferReceipt, { key: 'receipt', receipt }) : null,
      placement.canCopy
        ? el(
            'button',
            {
              key: 'copy-archive',
              type: 'button',
              disabled: [pending, placement.autoPending].some(Boolean),
              'data-action': 'archive-copy-from-server',
              onClick: placement.select,
            },
            t('deviceFiles.copyArchive')
          )
        : null,
      placement.status,
      placement.dialog,
      placement.autoSettings,
      server.status,
      server.dialog,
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
                onClick: refreshList,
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
      el(DeviceFileSelection, {
        key: 'files',
        files: page?.files ?? [],
        next: page?.next,
        previous,
        pending,
        onNext,
        onPrevious,
        exportFiles,
        restoreFiles: server.canRestore ? server.select : null,
        downloadFile,
        onRemove: setAsking,
      }),
      failed
        ? el(
            'p',
            { key: 'failed', role: 'alert' },
            t(
              typeof failed === 'string'
                ? `deviceFiles.${failed}`
                : 'chat.archive.deviceCopyFailed'
            )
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
              removeFile(file);
            },
            onNo: () => setAsking(null),
          })
        : null,
    ]
  );
};

export const ArchiveDeviceSettings = ({ api }) => {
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
      open ? el(Library, { key: 'library', api }) : null,
    ]
  );
};
