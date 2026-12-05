import React, { useState } from 'react';
import { useT } from './i18n.js';
import { nearbyServerBrowser } from './nearby-servers.js';

const el = React.createElement;

export const NearbyServerPicker = ({ onChoose }) => {
  const t = useT();
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState(null);
  const browse = nearbyServerBrowser();
  if (!browse) {
    return null;
  }

  const search = async () => {
    setResults([]);
    setStatus('searching');
    try {
      const origins = await browse();
      setResults(origins);
      setStatus(origins.length ? 'results' : 'empty');
    } catch {
      setStatus('failed');
    }
  };

  return el('div', { className: 'col' }, [
    el(
      'div',
      { key: 'search', className: 'row' },
      el(
        'button',
        { type: 'button', disabled: status === 'searching', onClick: search },
        t('guide.nearbyServers.search')
      )
    ),
    status
      ? el(
          'p',
          { key: 'status', className: 'meta', role: 'status' },
          t(`guide.nearbyServers.${status}`)
        )
      : null,
    results.length
      ? el(
          'ul',
          { key: 'results', className: 'nearby-server-list' },
          results.map((origin) =>
            el(
              'li',
              { key: origin },
              el(
                'button',
                { type: 'button', onClick: () => onChoose(origin) },
                origin
              )
            )
          )
        )
      : null,
  ]);
};
