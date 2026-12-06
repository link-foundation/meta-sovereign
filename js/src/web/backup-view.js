import React, { useEffect, useRef, useState } from 'react';
import { api as defaultApi } from './dom.js';
import { useT, useDates } from './i18n.js';
import { useFeedbackRead } from './feedback-read.js';
import { PageLoading } from './spinner.js';
import { ConfirmDialog } from './settings-confirm.js';
import {
  CopyRecoveryDump,
  RestoreDeviceDump,
} from './backup-device-restore.js';
import { isCopyableRecoveryFile } from './local-recovery-dump.js';
import { RECOVERY_FORMATS } from '../storage/recovery-formats.js';
import {
  downloadDeviceFile,
  MAX_DEVICE_FILE_BYTES,
  readDeviceDownload,
} from './device-file-download.js';

const el = React.createElement;
const MAX_HOURS = Math.floor(0x7fffffff / 3_600_000);

const confirmed = (action, result) =>
  action === 'saved'
    ? result.ok === true && result.settings?.available === true
    : action === 'created'
      ? typeof result.file === 'string' && Array.isArray(result.recovery)
      : Number.isInteger(result.restored) && result.restored >= 0;

const backupStatus = (action, result, t) => {
  if (result?.ok === false || result?.error) {
    return t('backup.refused', {
      reason: result.error ?? result.code ?? t('backup.failed'),
    });
  }
  if (!result || !confirmed(action, result)) {
    return t('backup.failed');
  }
  return t(`backup.${action}${result.refreshRequired ? 'Reload' : ''}`, {
    count: result.restored ?? result.recovery?.length ?? 0,
  });
};

const Schedule = ({ settings, save, busy, t }) => {
  const [hours, setHours] = useState(String(settings.intervalHours));
  const [keep, setKeep] = useState(String(settings.keep));
  const [formats, setFormats] = useState(settings.formats);
  const field = (name, value, set, max) =>
    el('label', { key: name, className: 'chat-form-field' }, [
      el('span', { key: 'l' }, t(`backup.${name}`)),
      el('input', {
        key: 'i',
        type: 'number',
        min: 0,
        max,
        step: name === 'hours' ? 'any' : 1,
        required: true,
        value,
        disabled: busy,
        'data-field': `backup-${name}`,
        onChange: (event) => set(event.target.value),
      }),
    ]);
  return el(
    'form',
    {
      className: 'card col',
      'data-section': 'recovery-schedule',
      onSubmit: (event) => {
        event.preventDefault();
        save({ intervalHours: Number(hours), keep: Number(keep), formats });
      },
    },
    [
      el('h3', { key: 'h' }, t('backup.schedule')),
      el('p', { key: 'hint', className: 'meta' }, t('backup.scheduleHint')),
      el('div', { key: 'numbers', className: 'row' }, [
        field('hours', hours, setHours, MAX_HOURS),
        field('retention', keep, setKeep, 10_000),
      ]),
      el('fieldset', { key: 'formats', disabled: busy }, [
        el('legend', { key: 'l' }, t('backup.formats')),
        el(
          'div',
          { key: 'choices', className: 'row' },
          ['text', 'binary'].map((format) =>
            el('label', { key: format, className: 'check' }, [
              el('input', {
                key: 'i',
                type: 'checkbox',
                checked: formats.includes(format),
                'data-field': `backup-${format}`,
                onChange: (event) =>
                  setFormats((before) =>
                    event.target.checked
                      ? [...before, format]
                      : before.filter((item) => item !== format)
                  ),
              }),
              ` ${t(`backup.format.${format}`)}`,
            ])
          )
        ),
      ]),
      el(
        'button',
        {
          key: 'save',
          type: 'submit',
          disabled: busy,
          'data-action': 'backup-save',
        },
        t('backup.save')
      ),
    ]
  );
};

const Files = ({ files, busy, restore, download, copy, t, dateTime }) =>
  files.length
    ? files.map((file) =>
        el(
          'div',
          {
            key: file.file,
            className: 'card row',
            'data-backup-file': file.file,
          },
          [
            el('div', { key: 'info', className: 'col grow' }, [
              el(
                'strong',
                { key: 'name', className: 'backup-filename' },
                file.file
              ),
              el(
                'span',
                { key: 'format', className: 'meta' },
                t(`backup.format.${file.format ?? 'archive'}`)
              ),
              el(
                'span',
                { key: 'meta', className: 'meta' },
                t('backup.itemMeta', {
                  size: file.size,
                  timestamp: dateTime(file.mtime),
                  state: t(
                    file.encrypted ? 'backup.encrypted' : 'backup.plain'
                  ),
                })
              ),
            ]),
            el('div', { key: 'actions', className: 'row' }, [
              file.downloadable && download
                ? file.size <= MAX_DEVICE_FILE_BYTES
                  ? el(
                      'button',
                      {
                        key: 'download',
                        type: 'button',
                        disabled: busy,
                        'data-action': 'backup-download',
                        onClick: () => download(file),
                      },
                      t('backup.download')
                    )
                  : el(
                      'span',
                      { key: 'download-size', className: 'meta' },
                      t('backup.downloadTooLarge')
                    )
                : null,
              copy && isCopyableRecoveryFile(file)
                ? el(
                    'button',
                    {
                      key: 'copy',
                      type: 'button',
                      disabled: busy,
                      'data-action': 'backup-copy-to-device',
                      onClick: () => copy(file),
                    },
                    t('backup.copyToDevice')
                  )
                : null,
              el(
                'button',
                {
                  key: 'restore',
                  type: 'button',
                  disabled: busy,
                  onClick: () => restore(file.file),
                },
                t('backup.restore')
              ),
            ]),
          ]
        )
      )
    : el('p', { className: 'meta' }, t('backup.empty'));

const readRecoveryFile = async (api, file, signal) => {
  const response = await api.recoveryFile(file.file, signal);
  const blob = await readDeviceDownload(response, file.size, signal);
  return { blob, name: file.file };
};

const useRecoveryDownload = ({ t, setStatus, refresh, working }) => {
  const [pending, setPending] = useState(false);
  const downloadRequest = useRef(null);
  useEffect(() => () => downloadRequest.current?.abort(), []);
  const download = async (load) => {
    if (working || downloadRequest.current) {
      return;
    }
    const request = new globalThis.AbortController();
    downloadRequest.current = request;
    const { signal } = request;
    setPending(true);
    setStatus(t('backup.working'));
    try {
      const { blob, name } = await load(signal);
      const state = await downloadDeviceFile(blob, name, signal);
      if (!signal.aborted) {
        setStatus(t(`backup.download.${state}`));
      }
    } catch (error) {
      if (!signal.aborted) {
        setStatus(
          t(
            error?.code === 'BACKUP_SIZE'
              ? 'backup.localTooLarge'
              : 'backup.download.failed'
          )
        );
        refresh();
      }
    } finally {
      downloadRequest.current = null;
      if (!signal.aborted) {
        setPending(false);
      }
    }
  };
  return { pending, download };
};

const LocalRecovery = ({ busy, download, t }) =>
  el('section', { className: 'card col' }, [
    el('h3', { key: 'title' }, t('backup.localTitle')),
    el('p', { key: 'scope', className: 'meta' }, t('backup.localHint')),
    el(
      'div',
      { key: 'formats', className: 'row' },
      RECOVERY_FORMATS.map((format) =>
        el(
          'button',
          {
            key: format,
            type: 'button',
            disabled: busy,
            'data-action': `backup-local-download-${format}`,
            onClick: () => download(format),
          },
          t(`backup.format.${format}`)
        )
      )
    ),
  ]);

const CreateBackup = ({ busy, create, passphrase, setPassphrase, t }) =>
  el('div', { className: 'row' }, [
    el('input', {
      key: 'pass',
      type: 'password',
      placeholder: t('backup.passphrasePlaceholder'),
      'aria-label': t('backup.passphrasePlaceholder'),
      className: 'grow',
      value: passphrase,
      disabled: busy,
      onChange: (event) => setPassphrase(event.target.value),
    }),
    el(
      'button',
      {
        key: 'button',
        type: 'button',
        className: 'primary',
        disabled: busy,
        'data-action': 'backup-create',
        onClick: create,
      },
      t('backup.create')
    ),
  ]);

const useRecoverySources = (api) =>
  useFeedbackRead(async () => {
    const [settings, files, destination, local, restoreLocal, copyOrigin] =
      await Promise.all([
        api.recoverySettings(),
        api.listBackups(),
        api.recoveryRestoreDestination?.(),
        api.localRecoveryAvailable?.(),
        api.localRecoveryRestoreAvailable?.(),
        api.recoveryCopyOrigin?.(),
      ]);
    return { settings, files, destination, local, restoreLocal, copyOrigin };
  }, 'backups');

export const BackupView = ({ api = defaultApi }) => {
  const t = useT();
  const { dateTime } = useDates();
  const read = useRecoverySources(api);
  const [passphrase, setPassphrase] = useState('');
  const [working, setWorking] = useState(false);
  const [status, setStatus] = useState('');
  const [restore, setRestore] = useState(null);
  const [copy, setCopy] = useState(null);
  const { pending, download } = useRecoveryDownload({
    t,
    setStatus,
    refresh: read.refresh,
    working,
  });
  const busy = working || pending;
  const downloadRemote = (file) =>
    download((signal) => readRecoveryFile(api, file, signal));
  const run = async (action, task) => {
    if (busy) {
      return;
    }
    setWorking(true);
    setStatus(t('backup.working'));
    try {
      setStatus(backupStatus(action, await task(), t));
    } catch {
      setStatus(t('backup.failed'));
    } finally {
      setWorking(false);
      read.refresh();
    }
  };
  if (read.loading) {
    return el(PageLoading);
  }
  return el('div', { className: 'col' }, [
    el('h2', { key: 'h' }, t('backup.title')),
    read.data.settings.available
      ? el(React.Fragment, { key: 'available' }, [
          el('p', { key: 'hint', className: 'meta' }, t('backup.hint')),
          el(Schedule, {
            key: 'settings',
            settings: read.data.settings,
            busy,
            t,
            save: (settings) =>
              run('saved', () => api.saveRecoverySettings(settings)),
          }),
          el(CreateBackup, {
            key: 'create',
            busy,
            t,
            passphrase,
            setPassphrase,
            create: () =>
              run('created', () =>
                api.createBackup({ passphrase: passphrase || null })
              ),
          }),
          el('p', { key: 'raw', className: 'meta' }, t('backup.rawHint')),
        ])
      : el(
          'p',
          { key: 'unavailable', className: 'meta' },
          t(
            read.data.local
              ? 'backup.scheduleUnavailable'
              : 'backup.unavailable'
          )
        ),
    read.data.local
      ? el(LocalRecovery, {
          key: 'local',
          busy,
          t,
          download: (format) =>
            download((signal) => api.localRecoveryFile(format, signal)),
        })
      : null,
    el(RestoreDeviceDump, {
      key: 'restore-device',
      api,
      origin: read.data.destination,
      local: read.data.restoreLocal,
      busy,
      run,
      t,
    }),
    el(
      'p',
      { key: 'status', role: 'status', 'data-backup-status': true },
      status
    ),
    read.data.settings.available
      ? el(Files, {
          key: 'files',
          files: read.data.files,
          busy,
          restore: setRestore,
          download:
            typeof api.recoveryFile === 'function' ? downloadRemote : null,
          copy: read.data.copyOrigin
            ? (file) => setCopy({ file, origin: read.data.copyOrigin })
            : null,
          t,
          dateTime,
        })
      : null,
    el(CopyRecoveryDump, {
      key: 'copy',
      api,
      selected: copy,
      clear: () => setCopy(null),
      run,
      t,
    }),
    restore
      ? el(ConfirmDialog, {
          key: 'confirm',
          name: 'backup-restore',
          title: t('backup.restore'),
          text: t('backup.restoreAsk', { file: restore }),
          yes: t('backup.restore'),
          onNo: () => setRestore(null),
          onYes: () => {
            const file = restore;
            setRestore(null);
            run('restored', () => api.restoreBackup(file, passphrase || null));
          },
        })
      : null,
  ]);
};
