import React, { useId, useState } from 'react';
import { applyLocalServerOverride } from './connection-guides.js';
import { normalizeServerOrigin } from './discover.js';
import { useT } from './i18n.js';

const el = React.createElement;

export const ServerAddressForm = () => {
  const t = useT();
  const descriptionId = useId();
  const errorId = useId();
  const [address, setAddress] = useState('');
  const [error, setError] = useState(null);

  const apply = (event) => {
    event.preventDefault();
    if (!normalizeServerOrigin(address)) {
      setError('invalidAddress');
      return;
    }
    if (!applyLocalServerOverride(address)) {
      setError('storageFailure');
    }
  };

  return el('form', { className: 'col server-address-form', onSubmit: apply }, [
    el(
      'p',
      { key: 'hint', id: descriptionId, className: 'meta' },
      t('guide.localServer.overrideHint')
    ),
    el('div', { key: 'controls', className: 'row' }, [
      el('input', {
        key: 'address',
        type: 'url',
        required: true,
        'aria-label': t('guide.localServer.address'),
        'aria-describedby': error
          ? `${descriptionId} ${errorId}`
          : descriptionId,
        'aria-invalid': error === 'invalidAddress' || undefined,
        placeholder: 'http://127.0.0.1:8787',
        value: address,
        onChange: (event) => {
          setAddress(event.target.value);
          setError(null);
        },
      }),
      el(
        'button',
        { key: 'apply', type: 'submit', className: 'primary' },
        t('guide.useThisServer')
      ),
    ]),
    error
      ? el(
          'p',
          { key: 'error', id: errorId, role: 'alert' },
          t(`guide.localServer.${error}`)
        )
      : null,
  ]);
};
