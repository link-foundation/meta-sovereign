import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  discussionContext,
  discussionItem,
  discussionTargets,
  discussionText,
} from '../src/web/discussion-model.js';

const source = {
  key: 'vk:a/b',
  source: 'vk',
  chat: 'a/b',
  name: 'Private',
  personal: true,
};
const person = {
  key: 'telegram:42',
  source: 'telegram',
  chat: '42',
  personal: true,
  draft: 'keep me',
};

test('discussion excludes source, groups, bots and read-only recipients', () => {
  const blocked = [
    { personal: false },
    { bot: true },
    { deletedAccount: true },
    { xPublicThread: true },
    { hhRecordingOnly: true },
  ].map((fields) => ({ ...person, ...fields }));
  assert.deepEqual(discussionTargets([source, ...blocked, person], source), [
    person,
  ]);
});

test('discussion shares only explicitly included context', () => {
  const message = { body: 'one\ntwo' };
  const context = discussionContext(source, [message]);
  message.body = 'changed';
  assert.equal(discussionText(' Ask ', false, false), 'Ask');
  assert.equal(
    discussionText('Ask', context.reference),
    'Ask\n\nPrivate · #chat=vk:a%2Fb'
  );
  assert.equal(
    discussionText('Ask', false, context.excerpt),
    'Ask\n\n> one\n> two'
  );
  assert.equal(
    discussionContext(source, [{ ...message, pending: true }]).excerpt,
    ''
  );
  assert.equal(
    discussionContext(source, [{ body: 'a'.repeat(501) }]).excerpt.length,
    500
  );
});

test('queue uses destination only and leaves ordinary drafts untouched', () => {
  const { at, ...item } = discussionItem(Object.freeze(person), 'Ask', '1');
  assert.ok(Number.isFinite(Date.parse(at)));
  assert.deepEqual(item, {
    key: 'telegram:42',
    source: 'telegram',
    chat: '42',
    clientId: '1',
    text: 'Ask',
    attempts: 0,
    status: 'queued',
    noWebpage: true,
  });
  assert.equal(person.draft, 'keep me');
});

test('shared menu is available without Telegram export', async () => {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { ExportMenu } = await import('../src/web/chat-export.js');
  const render = (composer) =>
    renderToStaticMarkup(
      createElement(ExportMenu, { api: {}, chat: source, state: { composer } })
    );
  assert.equal(render({}), '');
  assert.match(render({ discuss: () => {} }), /data-action="chat-more"/);
});
