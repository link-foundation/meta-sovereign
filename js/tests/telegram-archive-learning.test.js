import test from 'node:test';
import assert from 'node:assert/strict';
import { learnSavedAnswers } from '../src/automation/question-store.js';
import { importInto } from '../src/sources/index.js';
import { withMessageVersions } from '../src/storage/message-versions.js';
import { createMemoryStore } from '../src/storage/universal.js';
import { replyLinkId } from '../src/web/message-parts.js';

const row = (id, fromId, text, fields = {}) => ({
  id,
  type: 'message',
  from: 'Alex',
  from_id: fromId,
  date_unixtime: String(1700000000 + id),
  text,
  ...fields,
});

const archive = (messages, owner = {}) => ({
  ...owner,
  chats: { list: [{ id: 700, type: 'private_group', messages }] },
});

test('Telegram Desktop owner ID binds consecutive outgoing answers and edit coverage', async () => {
  const store = withMessageVersions(createMemoryStore());
  const input = {
    personal_information: { user_id: 123, first_name: 'Alex' },
  };
  const messages = archive(
    [
      row(1, 'user456', 'Where are you based?'),
      row(2, 'user123', 'Berlin.', {
        reply_to_message_id: 1,
        edited: '2023-11-15T00:00:00',
        edited_unixtime: '1700006400',
      }),
      row(3, 'user123', 'Available remotely.'),
      row(4, 'user456', 'When could you start?'),
      row(5, 'user789', 'Tomorrow.'),
    ],
    input
  );
  for (let count = 0; count < 2; count++) {
    await importInto(store, 'telegram', JSON.stringify(messages));
  }
  const answer = await store.get('msg:telegram:2');
  assert.equal(answer.sender, 'user123');
  assert.equal(answer.outgoing, true);
  assert.equal(answer.edited, '2023-11-15T00:00:00.000Z');
  assert.equal(answer.replyTo, 'msg:telegram:1');
  assert.equal((await store.get('msg:telegram:5')).outgoing, false);

  const preview = await learnSavedAnswers(store);
  assert.equal(preview.coverage.seen, 5);
  assert.equal(preview.coverage.incompleteRevisionChains, 1);
  assert.equal(preview.rules.length, 1);
  assert.equal(preview.rules[0].question, 'Where are you based?');
  const [learned] = preview.rules[0].answers;
  assert.equal(learned.text, 'Berlin.\nAvailable remotely.');
  assert.equal(learned.count, 1);
  assert.deepEqual(learned.evidence, ['msg:telegram:2', 'msg:telegram:3']);
});

test('Telegram Desktop will not infer ownership by name or from another peer kind', async () => {
  const store = createMemoryStore();
  const messages = [
    row(1, 'user456', 'Where are you based?'),
    row(2, 'channel123', 'Berlin.'),
    row(3, undefined, 'Paris.'),
    row(4, 'user123', 'Madrid.'),
  ];
  await importInto(store, 'telegram', archive(messages));
  assert.equal((await store.get('msg:telegram:4')).outgoing, undefined);
  assert.deepEqual((await learnSavedAnswers(store)).rules, []);

  await importInto(
    store,
    'telegram',
    archive(messages.slice(0, 3), {
      personal_information: { user_id: '123', first_name: 'Alex' },
    })
  );
  assert.equal((await store.get('msg:telegram:2')).outgoing, false);
  assert.equal((await store.get('msg:telegram:3')).outgoing, undefined);
  assert.deepEqual((await learnSavedAnswers(store)).rules, []);
});

test('Telegram Desktop links the local imported reply and keeps another peer separate', async () => {
  const store = createMemoryStore();
  await importInto(store, 'telegram', {
    personal_information: { user_id: 123 },
    chats: {
      list: [
        { id: 500, messages: [row(1, 'user654', 'A different chat.')] },
        {
          id: 700,
          messages: [
            row(1, 'user456', 'Where are you based?'),
            row(2, 'user123', 'Berlin.', { reply_to_message_id: 1 }),
            row(3, 'user456', 'When could you start?'),
            row(4, 'user123', 'Tomorrow.', {
              reply_to_message_id: 3,
              reply_to_peer_id: 'channel600',
              edited: '2023-11-15T00:00:00',
            }),
          ],
        },
      ],
    },
  });
  assert.equal(
    replyLinkId(await store.get('msg:telegram:2')),
    'msg:telegram:700:1'
  );
  const foreign = await store.get('msg:telegram:4');
  assert.equal(replyLinkId(foreign), 'msg:telegram:channel600:3');
  assert.equal(foreign.edited, true);
  const { rules } = await learnSavedAnswers(store);
  assert.equal(rules.length, 1);
  assert.equal(rules[0].answers[0].text, 'Berlin.');
});
