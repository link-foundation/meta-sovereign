import React, {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { deviceCopy } from './archive-device-copy-browser.js';
import { copyArchiveCatalog } from './archive-device-placement.js';
import { archivePlacementPolicy } from './archive-placement-policy.js';
import { useT } from './i18n.js';
import { READ_RECOVERED_EVENT } from './read-retry.js';
import { ConfirmDialog } from './settings-confirm.js';
import { bytesText } from './settings-storage.js';
import { MAX_COPY_BYTES } from '../sources/archive/device-transfer.js';

const el = React.createElement;

const useArchiveOrigin = (api) => {
  const [origin, setOrigin] = useState(null);
  useEffect(() => {
    if (!api.archiveCatalogOrigin) {
      return undefined;
    }
    let active;
    const read = () => {
      active?.abort();
      active = new globalThis.AbortController();
      const { signal } = active;
      api
        .archiveCatalogOrigin(signal)
        .then((value) => {
          if (!signal.aborted) {
            setOrigin(value);
          }
        })
        .catch(() => {});
    };
    read();
    globalThis.addEventListener(READ_RECOVERED_EVENT, read);
    return () => {
      active?.abort();
      globalThis.removeEventListener(READ_RECOVERED_EVENT, read);
    };
  }, [api]);
  return origin;
};

const CopyReceipt = ({ receipt, t, automatic = false }) =>
  el(
    'div',
    {
      role:
        receipt.state === 'finished' && !receipt.failed ? 'status' : 'alert',
      'data-archive-placement-receipt': automatic ? undefined : receipt.state,
      'data-archive-automatic-receipt': automatic ? receipt.state : undefined,
    },
    [
      el('p', { key: 'state' }, t(`deviceFiles.archiveCopy.${receipt.state}`)),
      el(
        'p',
        { key: 'counts', className: 'meta' },
        t('deviceFiles.archiveCopyCounts', receipt)
      ),
      automatic && receipt.excluded
        ? el(
            'p',
            { key: 'excluded', className: 'meta' },
            t('deviceFiles.archiveAutoExcluded', receipt)
          )
        : null,
    ]
  );

const AutomaticPlacement = ({ origin, state, pending, t }) => {
  const [selected, setSelected] = useState(null);
  const [failed, setFailed] = useState(false);
  const save = (source) => {
    setSelected(null);
    setFailed(!archivePlacementPolicy.setSource(source));
  };
  const start = t('deviceFiles.archiveAutoStart');
  return el('div', { 'data-archive-placement-policy': '' }, [
    state.source
      ? el(
          'p',
          { key: 'source', className: 'meta' },
          t('deviceFiles.archiveAutoSource', state)
        )
      : null,
    origin && origin !== state.source
      ? el(
          'button',
          {
            key: 'start',
            type: 'button',
            'data-action': 'archive-auto-start',
            disabled: pending,
            onClick: () => setSelected(origin),
          },
          start
        )
      : null,
    state.source
      ? el(
          'button',
          {
            key: 'stop',
            type: 'button',
            'data-action': 'archive-auto-stop',
            onClick: () => save(null),
          },
          t('deviceFiles.archiveAutoStop')
        )
      : null,
    state.pending
      ? el(
          'p',
          { key: 'copying', role: 'status' },
          t('deviceFiles.archiveCopying')
        )
      : state.receipt
        ? el(CopyReceipt, {
            key: 'receipt',
            receipt: state.receipt,
            t,
            automatic: true,
          })
        : null,
    failed
      ? el(
          'p',
          { key: 'failed', role: 'alert' },
          t('deviceFiles.archiveAutoRefused')
        )
      : null,
    selected
      ? el(ConfirmDialog, {
          key: 'dialog',
          name: 'enable-automatic-archive',
          title: start,
          text: t('deviceFiles.archiveAutoConfirm', {
            source: selected,
            limit: bytesText(MAX_COPY_BYTES),
          }),
          yes: start,
          onYes: () => save(selected),
          onNo: () => setSelected(null),
          danger: false,
        })
      : null,
  ]);
};

export const useArchivePlacement = (api, refreshList) => {
  const t = useT();
  const origin = useArchiveOrigin(api);
  const automatic = useSyncExternalStore(
    archivePlacementPolicy.subscribe,
    archivePlacementPolicy.snapshot
  );
  useEffect(() => {
    if (automatic.receipt?.saved) {
      refreshList();
    }
  }, [automatic.receipt, refreshList]);
  const [selected, setSelected] = useState(null);
  const [pending, setPending] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const request = useRef(null);
  const lifetime = useRef(null);
  useEffect(() => {
    const active = new globalThis.AbortController();
    lifetime.current = active;
    return () => {
      active.abort();
      request.current?.abort();
    };
  }, []);

  const copy = async () => {
    if (request.current || !selected) {
      return;
    }
    const active = new globalThis.AbortController();
    const lifetimeSignal = lifetime.current.signal;
    request.current = active;
    setSelected(null);
    setPending(true);
    setReceipt(null);
    try {
      const result = await copyArchiveCatalog({
        open: api.openArchiveCatalog,
        device: deviceCopy,
        origin: selected,
        signal: active.signal,
      });
      if (!lifetimeSignal.aborted) {
        setReceipt(result);
        refreshList();
      }
    } finally {
      request.current = null;
      if (!lifetimeSignal.aborted) {
        setPending(false);
      }
    }
  };
  const title = t('deviceFiles.copyArchive');
  return {
    pending,
    canCopy: Boolean(origin),
    autoPending: automatic.pending,
    autoSettings: el(AutomaticPlacement, {
      key: 'automatic-archive',
      origin,
      state: automatic,
      pending,
      t,
    }),
    select: () => setSelected(origin),
    dialog: selected
      ? el(ConfirmDialog, {
          key: 'catalog-dialog',
          name: 'copy-archive-to-device',
          title,
          text: t('deviceFiles.confirmArchiveCopy', {
            source: selected,
            limit: bytesText(MAX_COPY_BYTES),
          }),
          yes: title,
          onYes: copy,
          onNo: () => setSelected(null),
          danger: false,
        })
      : null,
    status: pending
      ? el('div', { key: 'catalog-status', className: 'row' }, [
          el(
            'span',
            { key: 'progress', role: 'status' },
            t('deviceFiles.archiveCopying')
          ),
          el(
            'button',
            {
              key: 'cancel',
              type: 'button',
              'data-action': 'archive-copy-cancel',
              onClick: () => request.current?.abort(),
            },
            t('common.cancel')
          ),
        ])
      : receipt
        ? el(CopyReceipt, { key: 'catalog-receipt', receipt, t })
        : null,
  };
};
