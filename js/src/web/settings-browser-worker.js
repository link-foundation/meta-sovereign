import React, { useId, useState } from 'react';
import { useT } from './i18n.js';
import {
  browserWorker,
  connectBrowserWorker,
  disconnectBrowserWorker,
} from './browser-worker-connection.js';

const el = React.createElement;

export const BrowserWorkerSettings = () => {
  const t = useT();
  const descriptionId = useId();
  const [origin, setOrigin] = useState('');
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const update = async (event) => {
    event.preventDefault();
    if (busy) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (browserWorker) {
        disconnectBrowserWorker();
      } else {
        await connectBrowserWorker({ origin, key });
      }
      globalThis.location.reload();
    } catch (failure) {
      setError(failure.code);
      setBusy(false);
    }
  };

  return el(
    'form',
    {
      className: 'col',
      onSubmit: update,
      'data-browser-worker-settings': true,
      'aria-describedby': descriptionId,
      autoComplete: 'off',
    },
    [
      el('h4', { key: 'title' }, t('settings.browserWorker.title')),
      el(
        'p',
        { key: 'hint', id: descriptionId, className: 'meta' },
        t('settings.browserWorker.hint')
      ),
      browserWorker
        ? el(
            'p',
            { key: 'address', role: 'status' },
            t('settings.browserWorker.configured', {
              origin: browserWorker.origin,
            })
          )
        : el(React.Fragment, { key: 'fields' }, [
            el('label', { key: 'origin', className: 'col' }, [
              t('settings.browserWorker.address'),
              el('input', {
                key: 'input',
                type: 'url',
                required: true,
                placeholder: 'https://worker.example:8790',
                value: origin,
                onChange: (event) => setOrigin(event.target.value),
              }),
            ]),
            el('label', { key: 'key', className: 'col' }, [
              t('settings.browserWorker.key'),
              el('input', {
                key: 'input',
                type: 'password',
                required: true,
                autoComplete: 'new-password',
                spellCheck: false,
                value: key,
                onChange: (event) => setKey(event.target.value),
              }),
            ]),
          ]),
      el(
        'div',
        { key: 'action', className: 'row' },
        el(
          'button',
          { type: 'submit', className: 'primary', disabled: busy },
          t(
            `settings.browserWorker.${browserWorker ? 'disconnect' : busy ? 'checking' : 'connect'}`
          )
        )
      ),
      error
        ? el(
            'p',
            { key: 'error', role: 'alert' },
            t(`settings.browserWorker.${error}`)
          )
        : null,
    ]
  );
};
