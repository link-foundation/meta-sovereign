import React, { useEffect, useState } from 'react';
import { api } from './dom.js';
import { useT } from './i18n.js';

const states = new Set(['connecting', 'connected', 'waiting']);
const REFRESH_MS = 5000;

export const ServerReplicationStatus = () => {
  const t = useT();
  const [status, setStatus] = useState(null);
  useEffect(() => {
    const request = new AbortController();
    let timer;
    let configured = false;
    const refresh = async () => {
      const result = await api
        .replicationStatus({ signal: request.signal })
        .catch(() => null);
      if (request.signal.aborted) {
        return;
      }
      if (result) {
        configured = states.has(result.syncPeer);
        setStatus(configured ? result.syncPeer : null);
      } else if (configured) {
        setStatus('unavailable');
      }
      if (configured) {
        timer = globalThis.setTimeout(refresh, REFRESH_MS);
      }
    };
    refresh();
    return () => {
      request.abort();
      globalThis.clearTimeout(timer);
    };
  }, []);
  if (!status) {
    return null;
  }
  return React.createElement(
    'p',
    { className: 'meta', role: 'status', 'data-server-replication': status },
    t(`settings.replication.${status}`)
  );
};
