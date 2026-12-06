import React, { useEffect, useRef, useState } from 'react';
import { deviceCopy } from './archive-device-copy-browser.js';
import { useT } from './i18n.js';
import { ConfirmDialog } from './settings-confirm.js';

const el = React.createElement;

const confirmedReceipt = (answer, count) =>
  Number.isSafeInteger(answer?.saved) &&
  answer.saved >= 0 &&
  Array.isArray(answer.failed) &&
  answer.saved + answer.failed.length === count
    ? { saved: answer.saved, failed: answer.failed.length }
    : null;

export const useRestoreArchiveToServer = (api) => {
  const t = useT();
  const [destination, setDestination] = useState(null);
  const [selected, setSelected] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [pending, setPending] = useState(false);
  const request = useRef(null);
  const lifetime = useRef(null);
  useEffect(() => {
    const active = new globalThis.AbortController();
    lifetime.current = active;
    api
      .archiveDeviceDestination?.(active.signal)
      .then((origin) => {
        if (!active.signal.aborted) {
          setDestination(origin);
        }
      })
      .catch(() => {});
    return () => {
      active.abort();
      request.current?.abort();
    };
  }, [api]);

  const restore = async () => {
    if (request.current || !selected || !destination) {
      return;
    }
    const lifetimeSignal = lifetime.current.signal;
    const active = new globalThis.AbortController();
    request.current = active;
    setPending(true);
    setSelected(null);
    setReceipt(null);
    try {
      const bundle = await deviceCopy.exportTransfers(selected, active.signal);
      const answer = await api.restoreArchiveDevice(
        bundle,
        destination,
        active.signal
      );
      if (!lifetimeSignal.aborted) {
        setReceipt(
          confirmedReceipt(answer, selected.length) ?? { unknown: true }
        );
      }
    } catch (error) {
      if (!lifetimeSignal.aborted) {
        setReceipt({ unknown: true, oversized: error?.code === 'bundle-size' });
      }
    } finally {
      request.current = null;
      if (!lifetimeSignal.aborted) {
        setPending(false);
      }
    }
  };

  const title = t('deviceFiles.copyToServer');
  return {
    canRestore: Boolean(destination),
    select: setSelected,
    pending,
    dialog: selected
      ? el(ConfirmDialog, {
          key: 'server-dialog',
          name: 'copy-archive-to-server',
          title,
          text: t('deviceFiles.confirmServerCopy', {
            count: selected.length,
            destination,
          }),
          yes: title,
          onYes: restore,
          onNo: () => setSelected(null),
          danger: false,
        })
      : null,
    status: pending
      ? el('div', { key: 'server-status', className: 'row' }, [
          el(
            'span',
            { key: 'progress', role: 'status' },
            t('deviceFiles.copyingToServer')
          ),
          el(
            'button',
            {
              key: 'cancel',
              type: 'button',
              onClick: () => request.current?.abort(),
            },
            t('common.cancel')
          ),
        ])
      : receipt
        ? el(
            'p',
            {
              key: 'server-status',
              role: receipt.unknown ? 'alert' : 'status',
            },
            receipt.oversized
              ? t('deviceFiles.bundleSize')
              : receipt.unknown
                ? t('deviceFiles.serverCopyUnknown')
                : t('deviceFiles.serverCopyResult', receipt)
          )
        : null,
  };
};
