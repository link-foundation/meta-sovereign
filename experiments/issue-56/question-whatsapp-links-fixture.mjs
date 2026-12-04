import { createWhatsAppCloudLive } from '../../js/src/sources/whatsapp.js';
import { createMemoryStore } from '../../js/src/storage/universal.js';
import { normalizeAutomation } from '../../js/src/automation/automations.js';

export const whatsappChat = '15555550101';
export const whatsappQuestion = 'Do you have relevant experience?';
export const whatsappTarget =
  'https://www.facebook.com/post?revision=One#Review';
export const whatsappChangedTarget = whatsappTarget.replace('One', 'Two');
export const whatsappContactEmail = 'Hiring+Review@example.test';
export const whatsappContactPhone = '+1 (202) 555-0146';
export const whatsappContactTargets = [
  whatsappTarget,
  `mailto:${whatsappContactEmail}`,
  'tel:+12025550146',
];
export const whatsappQuestionRule = {
  id: 'qa-rule:whatsapp-links',
  question: whatsappQuestion,
  answers: [{ text: 'Five years.', approved: true }],
};
export const whatsappQuestionAutomation = normalizeAutomation({
  id: 'automation:whatsapp-links',
  name: 'WhatsApp destination review',
  mode: 'auto',
  action: { kind: 'answer-questions' },
  conditions: { mutual: false, cooldownDays: 0 },
  pacing: { typing: false },
});

export const whatsappWebhookFixture = (fields = {}) => ({
  object: 'whatsapp_business_account',
  entry: [
    {
      changes: [
        {
          field: 'messages',
          value: {
            metadata: { phone_number_id: 'fixture-business' },
            messages: [
              {
                id: 'wamid.question',
                from: whatsappChat,
                timestamp: '1795305600',
                type: 'text',
                ...(fields.type && fields.type !== 'text'
                  ? {}
                  : { text: { body: whatsappQuestion } }),
                ...fields,
              },
            ],
          },
        },
      ],
    },
  ],
});

export const whatsappQuestionMessage = async (fields) => {
  const { links } = await createWhatsAppCloudLive().pullMessages({
    webhookPayload: whatsappWebhookFixture(fields),
  });
  return links[0];
};

export const whatsappSelection = (type) =>
  whatsappQuestionMessage({
    id: 'wamid.selection',
    timestamp: '1795305601',
    context: { id: 'wamid.menu' },
    ...(type === 'button'
      ? { type, button: { payload: 'experience', text: whatsappQuestion } }
      : {
          type: 'interactive',
          interactive: {
            type,
            [type]: { id: 'experience', title: whatsappQuestion },
          },
        }),
  });

export const whatsappReferralQuestion = (url = whatsappTarget) =>
  whatsappQuestionMessage({
    referral: {
      source_type: 'post',
      source_url: url,
      image_url: 'https://example.test/transient-preview.jpg',
    },
  });

const contactFields = (phone = whatsappContactPhone) => ({
  id: 'wamid.contact',
  timestamp: '1795305599',
  type: 'contacts',
  contacts: [
    {
      name: { formatted_name: 'Fixture contact' },
      urls: [{ url: whatsappTarget }],
      emails: [{ email: whatsappContactEmail }],
      phones: [{ phone, wa_id: 'opaque-fixture-id' }],
    },
  ],
});

export const whatsappContactCard = (phone) =>
  whatsappQuestionMessage(contactFields(phone));

export const whatsappContactWebhookFixture = () => {
  const payload = whatsappWebhookFixture();
  payload.entry[0].changes[0].value.messages.unshift({
    from: whatsappChat,
    ...contactFields(),
  });
  return payload;
};

export const seedWhatsappImportLinks = async () => {
  const store = createMemoryStore();
  await store.putMany([whatsappQuestionRule, whatsappQuestionAutomation]);
  return store;
};

export const seedWhatsappSelection = async () => {
  const store = await seedWhatsappImportLinks();
  await store.put(await whatsappSelection('button_reply'));
  return store;
};

export const seedWhatsappQuestionLinks = async () => {
  const store = await seedWhatsappImportLinks();
  await store.put(await whatsappReferralQuestion());
  return store;
};

export const seedWhatsappContactLinks = async () => {
  const store = await seedWhatsappImportLinks();
  await store.putMany([
    await whatsappContactCard(),
    await whatsappQuestionMessage(),
  ]);
  return store;
};
