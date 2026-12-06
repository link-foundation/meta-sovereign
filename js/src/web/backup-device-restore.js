import React, { useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from './settings-confirm.js';

const el = React.createElement;

const localErrors = {
  BACKUP_SIZE: 'backup.localTooLarge',
  BACKUP_TOO_NEW: 'backup.localRestoreNewer',
  BACKUP_BROWSER_VALUE: 'backup.localRestoreValue',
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
          const result = await api.restoreLocalRecovery(
            selected.file,
            owner.signal
          );
          if (result?.ok === false) {
            return {
              ok: false,
              error: t(localErrors[result.code] ?? 'backup.localRestoreFailed'),
            };
          }
          return result;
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
