import React, { useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from './settings-confirm.js';

const el = React.createElement;

const localErrors = {
  BACKUP_SIZE: 'backup.localTooLarge',
  BACKUP_TOO_NEW: 'backup.localRestoreNewer',
  BACKUP_BROWSER_VALUE: 'backup.localRestoreValue',
};

const localResult = (result, t) =>
  result?.ok === false
    ? {
        ok: false,
        error: t(localErrors[result.code] ?? 'backup.localRestoreFailed'),
      }
    : result;

export const CopyRecoveryDump = ({ api, selected, clear, run, t }) => {
  const request = useRef(null);
  useEffect(() => () => request.current?.abort(), []);
  if (!selected) {
    return null;
  }
  const label = t('backup.copyToDevice');
  return el(ConfirmDialog, {
    name: 'backup-copy-device',
    title: label,
    text: t('backup.copyToDeviceAsk', {
      file: selected.file.file,
      source: selected.origin,
    }),
    yes: label,
    danger: false,
    onNo: clear,
    onYes: () => {
      clear();
      run('copied', async () => {
        const owner = new globalThis.AbortController();
        request.current = owner;
        try {
          return localResult(
            await api.copyRecoveryToDevice(
              selected.file,
              selected.origin,
              owner.signal
            ),
            t
          );
        } finally {
          request.current = null;
        }
      });
    },
  });
};

export const RestoreDeviceDump = ({ api, origin, local, busy, run, t }) => {
  const [selected, setSelected] = useState(null);
  const input = useRef(null);
  const request = useRef(null);
  useEffect(() => () => request.current?.abort(), []);
  if (!origin && !local) {
    return null;
  }

  const restore = () => {
    setSelected(null);
    run('restored', async () => {
      const owner = new globalThis.AbortController();
      request.current = owner;
      try {
        if (selected.local) {
          return localResult(
            await api.restoreLocalRecovery(selected.file, owner.signal),
            t
          );
        }
        return await api.restoreRecoveryUpload(
          selected.file.slice(
            0,
            selected.file.size,
            'application/octet-stream'
          ),
          selected.origin,
          owner.signal
        );
      } finally {
        request.current = null;
      }
    });
  };

  const label = t('backup.restoreDevice');
  return el('div', { className: 'row' }, [
    el('input', {
      key: 'file',
      ref: input,
      type: 'file',
      accept: '.lino,.bin,application/octet-stream',
      hidden: true,
      'aria-label': label,
      'data-field': 'backup-restore-device',
      onChange: (event) => {
        const [file] = event.target.files;
        event.target.value = '';
        if (file) {
          setSelected({ file, origin, local });
        }
      },
    }),
    el(
      'button',
      {
        key: 'pick',
        type: 'button',
        disabled: busy,
        'data-action': 'backup-restore-device',
        onClick: () => input.current.click(),
      },
      label
    ),
    selected && !busy
      ? el(ConfirmDialog, {
          key: 'confirm',
          name: 'backup-restore-device',
          title: label,
          text: t(
            selected.local
              ? 'backup.localRestoreAsk'
              : 'backup.restoreDeviceAsk',
            {
              file: selected.file.name,
              destination: selected.origin,
            }
          ),
          yes: t('backup.restore'),
          onNo: () => setSelected(null),
          onYes: restore,
        })
      : null,
  ]);
};
