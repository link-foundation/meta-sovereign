import React, { useId, useState } from 'react';
import { applyLocalServerOverride } from './connection-guides.js';
import {
  clearServerOverride,
  normalizeServerOrigin,
  readServerOverride,
} from './discover.js';
import { useT } from './i18n.js';
import { NearbyServerPicker } from './nearby-server-picker.js';
import { runtimeOf } from './web-mode.js';

const el = React.createElement;

export const ServerAddressForm = ({ runtime = runtimeOf() } = {}) => {
  const t = useT();
  const addressId = useId();
  const descriptionId = useId();
  const errorId = useId();
  const [selected] = useState(() => readServerOverride());
  const [address, setAddress] = useState(selected ?? '');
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

  const changeAddress = (value) => {
    setAddress(value);
    setError(null);
  };

  const reset = () => {
    if (clearServerOverride()) {
      globalThis.location?.reload();
    } else {
      setError('resetFailure');
    }
  };

  return el('form', { className: 'col server-address-form', onSubmit: apply }, [
    el(
      'p',
      { key: 'hint', id: descriptionId, className: 'meta' },
      t('guide.localServer.overrideHint')
    ),
    el(
      'label',
      { key: 'label', htmlFor: addressId },
      t('guide.localServer.address')
    ),
    el('div', { key: 'controls', className: 'row' }, [
      el('input', {
        key: 'address',
        id: addressId,
        type: 'url',
        required: true,
        'aria-describedby': error
          ? `${descriptionId} ${errorId}`
          : descriptionId,
        'aria-invalid': error === 'invalidAddress' || undefined,
        placeholder:
          runtime === 'capacitor' ? undefined : 'http://127.0.0.1:8787',
        value: address,
        onChange: (event) => changeAddress(event.target.value),
      }),
      el(
        'button',
        { key: 'apply', type: 'submit', className: 'primary' },
        t('guide.useThisServer')
      ),
      selected
        ? el(
            'button',
            { key: 'reset', type: 'button', onClick: reset },
            t('guide.localServer.automatic')
          )
        : null,
    ]),
    el(NearbyServerPicker, { key: 'nearby', onChoose: changeAddress }),
    error
      ? el(
          'p',
          { key: 'error', id: errorId, role: 'alert' },
          t(`guide.localServer.${error}`)
        )
      : null,
  ]);
};
