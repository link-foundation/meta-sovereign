import { createHmac } from 'node:crypto';
import { startQuestionFixtureServer } from '../../js/tests/helpers/question-fixture-server.mjs';
import { whatsappContactWebhookFixture } from './question-whatsapp-links-fixture.mjs';

export const config = {
  MS_WHATSAPP_WEBHOOK_APP_SECRET: 'aa55'.repeat(8),
  MS_WHATSAPP_WEBHOOK_VERIFY_TOKEN: 'synthetic_verification_token'.repeat(2),
  MS_WHATSAPP_WEBHOOK_ACCOUNT_ID: '50000001',
  MS_WHATSAPP_WEBHOOK_PHONE_ID: '50000008',
};
export const callback = '/hooks/whatsapp';
export const signature = (body) =>
  `sha256=${createHmac('sha256', config.MS_WHATSAPP_WEBHOOK_APP_SECRET).update(body).digest('hex')}`;

export const eventFixture = () => {
  const event = whatsappContactWebhookFixture();
  event.entry[0].id = config.MS_WHATSAPP_WEBHOOK_ACCOUNT_ID;
  const change = event.entry[0].changes[0].value;
  change.messaging_product = 'whatsapp';
  change.metadata.phone_number_id = config.MS_WHATSAPP_WEBHOOK_PHONE_ID;
  return event;
};

export const statusFixture = (...statuses) => {
  const event = eventFixture();
  const { value } = event.entry[0].changes[0];
  delete value.messages;
  value.statuses = statuses;
  return event;
};

export const signedWhatsappServer = async ({
  enabled = true,
  localUi = false,
  ...options
} = {}) => {
  const previous = Object.entries(config).map(([name]) => [
    name,
    process.env[name],
  ]);
  for (const [name, value] of Object.entries(config)) {
    if (enabled) {
      process.env[name] = value;
    } else {
      delete process.env[name];
    }
  }
  let server;
  try {
    server = await startQuestionFixtureServer(options, localUi);
  } finally {
    for (const [name, value] of previous) {
      if (value === undefined) {
        delete process.env[name];
      } else {
        process.env[name] = value;
      }
    }
  }
  const base = `http://127.0.0.1:${server.port}`;
  return {
    base,
    close: server.close,
    post: (body, headers = {}, path = callback) =>
      fetch(base + path, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-hub-signature-256': signature(body),
          ...headers,
        },
        body,
      }),
  };
};
