// R-Z23: an export file the user picks is streamed to the server's importer
// (no base64, no 64 MB cap), whatever its network: a Facebook zip is read
// as Facebook (it went to the WhatsApp importer before), a WhatsApp zip
// keeps its media. Same-app check, uniform errors, temp file removed.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import http from 'node:http';
import { fixtureServerClose } from './helpers/fixture-server.mjs';
import os from 'node:os';
import path from 'node:path';
import { mkdtemp, readdir, rm } from 'node:fs/promises';

import {
  handleArchiveUpload,
  uploadName,
  UPLOAD_TIMEOUT_MS,
} from '../src/server/routes-archive-upload.js';
import { createMemoryStore } from '../src/storage/index.js';
import { sourceMessageLinkProperties } from '../src/sources/message-text-links.js';
import { chatQuestionTurn } from '../src/automation/question-chat-turn.js';
import { planAutomation } from '../src/automation/automations.js';
import {
  apiLink,
  apiLinkAutomation,
  apiLinkRule,
} from '../../experiments/issue-56/question-api-links-fixture.mjs';
import { archivedQuestion } from '../../experiments/issue-56/question-telegram-rich-fixture.mjs';
import { zipOf } from './helpers/zip-fixture.js';

const withRoutes = async (extra, run) => {
  const storeDir = await mkdtemp(path.join(os.tmpdir(), 'ms-upload-'));
  const store = createMemoryStore();
  const ctx = { storeDir, ...extra };
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    if (!(await handleArchiveUpload(store, req, res, url.pathname, ctx))) {
      res.statusCode = 404;
      res.end('{}');
    }
  });
  const close = fixtureServerClose(server, 'archive-upload');
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await run({ base, store, storeDir });
  } finally {
    await close();
    await rm(storeDir, { recursive: true, force: true });
  }
};

const upload = (base, source, name, bytes, headers = {}) =>
  fetch(
    `${base}/api/archive/upload?source=${source}&name=${encodeURIComponent(name)}`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/octet-stream', ...headers },
      body: bytes,
    }
  );

const THREAD = 'your_facebook_activity/messages/inbox/anna_Q1';
const facebookZip = () =>
  zipOf([
    [
      `${THREAD}/message_1.json`,
      JSON.stringify({
        participants: [{ name: 'Anna' }, { name: 'Me' }],
        title: 'Anna',
        thread_path: 'inbox/anna_Q1',
        messages: [
          { sender_name: 'Anna', timestamp_ms: 1700000000000, content: 'hi' },
          { sender_name: 'Me', timestamp_ms: 1700000001000, content: 'yo' },
        ],
      }),
      8,
    ],
  ]);

test('a Facebook zip is imported as Facebook, and its temp file removed', async () => {
  await withRoutes({}, async ({ base, store, storeDir }) => {
    const answer = await upload(
      base,
      'facebook',
      'facebook.zip',
      facebookZip()
    );
    assert.equal(answer.status, 200);
    const body = await answer.json();
    assert.equal(body.ok, true);
    assert.equal(body.imported, 2);
    const links = await store.query((l) => l.source === 'facebook');
    assert.equal(links.length, 2);
    assert.deepEqual(await readdir(path.join(storeDir, 'uploads')), []);
  });
});

test('a WhatsApp zip keeps its media in the store', async () => {
  await withRoutes({}, async ({ base, store, storeDir }) => {
    const zip = zipOf([
      [
        '_chat.txt',
        '[25.10.2026, 14:32:11] Anna: Hallo\n[25.10.2026, 14:33:00] Anna: <attached: 00000012-PHOTO-2026-10-25-14-33-00.jpg>',
        8,
      ],
      ['00000012-PHOTO-2026-10-25-14-33-00.jpg', 'jpegbytes'],
    ]);
    const body = await (
      await upload(base, 'whatsapp', 'WhatsApp Chat - Anna.zip', zip)
    ).json();
    assert.equal(body.ok, true);
    assert.equal(body.imported, 2);
    assert.equal(body.media.saved, 1);
    assert.equal((await store.query((l) => l.source === 'whatsapp')).length, 2);
    assert.equal(
      (await readdir(path.join(storeDir, 'media', 'whatsapp'))).length,
      1
    );
  });
});

test('Telegram ZIP uploads read the exact vCard beside the Desktop JSON', async () => {
  const sidecar = 'chats/chat_001/contacts/contact_1.vcard';
  const card = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    'FN:Fixture Recruiter',
    'EMAIL:Team@example.test',
    'URL:https://example.test/assignment?revision=One#Review',
    'END:VCARD',
  ].join('\r\n');
  const result = JSON.stringify({
    id: '7',
    type: 'personal_chat',
    messages: [
      {
        id: '1',
        type: 'message',
        from_id: 'user8',
        date: '2026-11-15T00:00:00Z',
        text: '',
        contact_information: { phone_number: '+1 202 555 0146' },
        contact_vcard: sidecar,
        contact_vcard_file_size: Buffer.byteLength(card),
      },
    ],
  });
  const decoy = [sidecar, card.replace('revision=One', 'revision=Two')];
  const matching = [`export/${sidecar}`, card, 8];
  await withRoutes({}, async ({ base, store, storeDir }) => {
    const importCard = async (...entries) => {
      const response = await upload(
        base,
        'telegram',
        'Telegram.zip',
        zipOf([['export/result.json', result], ...entries])
      );
      assert.equal(response.status, 200);
      assert.equal((await response.json()).imported, 1);
      return (await store.get('msg:telegram:1')).links;
    };
    assert.deepEqual(await importCard(decoy, matching), [
      'tel:+12025550146',
      'mailto:Team@example.test',
      'https://example.test/assignment?revision=One#Review',
    ]);
    assert.equal(await importCard(decoy), null);
    assert.equal(await importCard(matching, matching), null);
    assert.equal(
      await importCard([`export/${sidecar}`, card.slice(0, -1)]),
      null
    );
    assert.deepEqual(await readdir(path.join(storeDir, 'uploads')), []);
  });
});

test('Telegram rich ZIP uploads preserve the parsed question and exact destination in the shared store', async () => {
  await withRoutes({}, async ({ base, store, storeDir }) => {
    const uploadQuestion = async (target) => {
      const archive = JSON.stringify({
        id: '7',
        type: 'personal_chat',
        messages: [
          {
            id: '8',
            type: 'message',
            from_id: 'user8',
            date: '2026-11-15T00:00:00Z',
            rich_message: archivedQuestion(target),
          },
        ],
      });
      const response = await upload(
        base,
        'telegram',
        'Telegram.zip',
        zipOf([['export/result.json', archive, 8]])
      );
      assert.equal(response.status, 200);
      assert.equal((await response.json()).imported, 1);
      return store.get('msg:telegram:8');
    };
    const message = await uploadQuestion(apiLink.first);
    assert.equal(message.body, apiLink.question);
    assert.deepEqual(message.links, [apiLink.first]);
    const plan = planAutomation([apiLinkRule, message], apiLinkAutomation, {
      self: ['me'],
      targets: [{ source: 'telegram', chat: '7' }],
    });
    assert.equal(plan.drafts[0].answer.requiresReview, true);
    assert.equal((await uploadQuestion('http://')).links, null);
    assert.deepEqual(await readdir(path.join(storeDir, 'uploads')), []);
  });
});

test('WhatsApp ZIP uploads retain verified contact destinations beside the chat', async () => {
  const filename = 'Fixture Recruiter.vcf';
  const { question } = apiLink;
  const chat = [
    `[25.10.2026, 14:32:11] Anna: <attached: ${filename}>`,
    `[25.10.2026, 14:33:00] Anna: ${question}`,
  ].join('\n');
  const card = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    'FN:Fixture Recruiter',
    'TEL:+1 202 555 0146',
    'EMAIL:Team@example.test',
    'URL:https://example.test/assignment?revision=One#Review',
    'END:VCARD',
  ].join('\r\n');
  const decoy = [filename, card.replace('revision=One', 'revision=Two')];
  const matching = [`export/${filename}`, card, 8];
  await withRoutes({}, async ({ base, store, storeDir }) => {
    const importCard = async (...entries) => {
      const response = await upload(
        base,
        'whatsapp',
        'WhatsApp Chat - Anna.zip',
        zipOf([['export/_chat.txt', chat], ...entries])
      );
      assert.equal(response.status, 200);
      assert.equal((await response.json()).imported, 2);
      return store.query((l) => l.source === 'whatsapp');
    };
    const records = await importCard(decoy, matching);
    const message = records.find((link) => link.attachments);
    const links = [
      'tel:+12025550146',
      'mailto:Team@example.test',
      'https://example.test/assignment?revision=One#Review',
    ];
    assert.deepEqual(message.links, links);
    assert.deepEqual(sourceMessageLinkProperties(message), { links });
    const turn = chatQuestionTurn(records);
    assert.equal(turn.question, question);
    assert.deepEqual(turn.turn.messages[0].links, links);
    const [draft] = planAutomation(
      [apiLinkRule, ...records],
      apiLinkAutomation,
      {
        self: ['me'],
        targets: [{ source: 'whatsapp', chat: message.chat }],
      }
    ).drafts;
    assert.equal(draft.answer.requiresReview, true);
    assert.deepEqual(draft.answer.turn.messages[0].links, links);
    for (const legacy of [undefined, []]) {
      assert.deepEqual(
        sourceMessageLinkProperties({
          ...message,
          attachments: [{ type: 'contact', name: filename }],
          links: legacy,
        }),
        { links: null }
      );
    }
    assert.equal(message.attachments[0].file, matching[0]);
    for (const invalid of [[decoy], [matching, matching]]) {
      const imported = await importCard(...invalid);
      assert.equal(imported.find((link) => link.attachments).links, null);
      assert.equal(
        chatQuestionTurn(imported).reason,
        'question-turn-unavailable'
      );
    }

    const response = await upload(
      base,
      'whatsapp',
      'WhatsApp Chat - Anna.txt',
      chat
    );
    assert.equal(response.status, 200);
    const [plain] = await store.query(
      (l) => l.source === 'whatsapp' && l.attachments
    );
    assert.equal(plain.links, null);
    assert.deepEqual(await readdir(path.join(storeDir, 'uploads')), []);
  });
});

test('a file with nothing to import is a 400 in the uniform shape', async () => {
  await withRoutes({}, async ({ base, store }) => {
    const answer = await upload(
      base,
      'facebook',
      'other.zip',
      zipOf([['readme.txt', 'nothing here']])
    );
    assert.equal(answer.status, 400);
    const body = await answer.json();
    assert.equal(body.ok, false);
    assert.equal(body.code, 'bad-archive');
    assert.match(body.error, /no facebook export data/);
    assert.equal((await store.query()).length, 0);
  });
});

test('another site, a JSON post, an unknown network or a full disk are refused', async () => {
  await withRoutes({ diskFree: async () => 1024 }, async ({ base, store }) => {
    const foreign = await upload(base, 'facebook', 'f.zip', facebookZip(), {
      origin: 'https://evil.example',
    });
    assert.equal(foreign.status, 403);
    assert.equal((await foreign.json()).code, 'forbidden');
    const json = await upload(base, 'facebook', 'f.zip', facebookZip(), {
      'content-type': 'application/json',
    });
    assert.equal(json.status, 403);
    const unknown = await upload(base, 'nowhere', 'f.zip', facebookZip());
    assert.equal(unknown.status, 400);
    assert.equal((await unknown.json()).code, 'bad-source');
    const full = await upload(base, 'facebook', 'f.zip', facebookZip());
    assert.equal(full.status, 507);
    const body = await full.json();
    assert.equal(body.ok, false);
    assert.equal(body.code, 'low-disk');
    assert.equal((await store.query()).length, 0);
  });
});

test('an upload name is a plain file name', () => {
  assert.equal(uploadName('../../etc/passwd'), 'passwd');
  assert.equal(uploadName('C:\\Users\\me\\export.zip'), 'export.zip');
  assert.equal(uploadName('a\u0000b\nc.zip'), 'abc.zip');
  assert.equal(uploadName('..'), 'archive');
  assert.equal(uploadName(''), 'archive');
  assert.equal(uploadName(null), 'archive');
});

test('a big upload may take hours to arrive, not the default 5 minutes', () => {
  assert.ok(UPLOAD_TIMEOUT_MS >= 60 * 60_000);
  // Below the 6 h after which a temp folder counts as a crashed upload's.
  assert.ok(UPLOAD_TIMEOUT_MS < 6 * 60 * 60_000);
});
