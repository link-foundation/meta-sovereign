import React from 'react';
import { api } from '../dom.js';
import { formatDateTime, useLocaleContext, useT } from '../i18n.js';
import { isWhatsAppCloudStatus } from '../../transport/whatsapp-webhook-status.js';
import { useAcknowledgedResource } from './use-acknowledged-resource.js';

const el = React.createElement;

const statusMessage = (t, locale, data, busy) => {
  if (!data) {
    return t(busy ? 'whatsapp.cloud.loading' : 'whatsapp.cloud.unavailable');
  }
  if (data.state !== 'configured') {
    return t('whatsapp.cloud.disabled');
  }
  if (!data.latest) {
    return t('whatsapp.cloud.waiting', { path: data.callbackPath });
  }
  return t(
    data.latest.updated
      ? 'whatsapp.cloud.reconciled'
      : 'whatsapp.cloud.received',
    {
      at: formatDateTime(data.latest.at, locale),
      count: data.latest.imported,
      updated: data.latest.updated,
    }
  );
};

const loadStatus = async () => {
  const data = await api.whatsappCloud();
  return isWhatsAppCloudStatus(data) ? data : null;
};

export const WhatsAppCloudPanel = () => {
  const t = useT();
  const { locale } = useLocaleContext();
  const { data, busy, error, run } = useAcknowledgedResource(loadStatus);
  if (data?.state === 'local-device-only') {
    return null;
  }
  return el('div', { className: 'col', 'data-whatsapp-cloud': data?.state }, [
    el('h4', { key: 'title', className: 'meta' }, t('whatsapp.cloud.title')),
    el(
      'p',
      { key: 'state', className: 'meta', role: 'status' },
      statusMessage(t, locale, data, busy)
    ),
    error && data
      ? el(
          'p',
          { key: 'error', role: 'alert' },
          t('whatsapp.cloud.unavailable')
        )
      : null,
    el(
      'button',
      {
        key: 'refresh',
        type: 'button',
        disabled: busy,
        onClick: () => run(loadStatus, (_previous, next) => next),
      },
      t('whatsapp.cloud.refresh')
    ),
  ]);
};
