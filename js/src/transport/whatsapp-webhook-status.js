export const WHATSAPP_CALLBACK = '/hooks/whatsapp';
export const WHATSAPP_CLOUD_STATUS = '/api/whatsapp/cloud';

export const isWhatsAppCloudStatus = (value) => {
  if (value?.ok !== true) {
    return false;
  }
  if (value.state !== 'configured') {
    return ['disabled', 'local-device-only'].includes(value.state);
  }
  const { latest, callbackPath } = value;
  return (
    callbackPath === WHATSAPP_CALLBACK &&
    (latest === undefined ||
      (typeof latest?.at === 'string' &&
        Number.isFinite(Date.parse(latest.at)) &&
        Number.isSafeInteger(latest.imported) &&
        latest.imported >= 0 &&
        (latest.updated === undefined ||
          (Number.isSafeInteger(latest.updated) && latest.updated > 0))))
  );
};
