import { createDefaultSender } from '../../js/src/sources/browser-sender.js';
import { createWhatsAppCloudLive } from '../../js/src/sources/whatsapp.js';
import { whatsappChat } from './question-whatsapp-links-fixture.mjs';
import { config } from './whatsapp-signed-fixture.mjs';

export const outgoingId = 'wamid.fixture-out';
export const outgoingText = 'Five years of relevant experience.';
export const whatsAppAcceptedReceipt = (to, id) => ({
  messaging_product: 'whatsapp',
  contacts: [{ input: to, wa_id: to }],
  messages: [{ id }],
});
export const outgoingReceipt = whatsAppAcceptedReceipt(
  whatsappChat,
  outgoingId
);

export const mockWhatsAppSender = ({
  store,
  response = outgoingReceipt,
  beforeResponse,
} = {}) => {
  const requests = [];
  let browserSends = 0;
  const live = createWhatsAppCloudLive({
    token: 'fixture-only',
    phoneNumberId: config.MS_WHATSAPP_WEBHOOK_PHONE_ID,
    baseUrl: 'https://whatsapp.invalid/v22.0',
    fetchImpl: async (url, init) => {
      const body = JSON.parse(init.body);
      requests.push({ path: new URL(url).pathname, body });
      await beforeResponse?.(body);
      return globalThis.Response.json(response);
    },
  });
  const send = createDefaultSender({
    getSource: () => ({ live }),
    store,
    browser: {
      async send() {
        browserSends += 1;
        return { status: 'sent' };
      },
    },
  });
  return { send, requests, browserSends: () => browserSends };
};
