import React from 'react';

export const ApplicationCollectionReceipt = ({ receipt, t }) => {
  const state =
    receipt.vacancyInsights === false
      ? 'insights-off'
      : receipt.testMode
        ? 'preview'
        : receipt.collectVacancies === false
          ? 'memory'
          : 'enabled';
  const key = {
    'insights-off': 'vacancyInsightsOff',
    preview: 'collectionPreview',
    memory: 'collectionMemory',
    enabled: 'collectionEnabled',
  }[state];
  return React.createElement(
    'p',
    { 'data-application-collection': state },
    t(`application.${key}`)
  );
};
