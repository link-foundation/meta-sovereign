import assert from 'node:assert/strict';
import { mkdtemp, rm, truncate, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { runCli } from '../src/cli/index.js';
import { getSource, pullLiveInto } from '../src/sources/index.js';
import { openDualStore } from '../src/storage/index.js';
import { createMemoryStore } from '../src/storage/universal.js';
import { WHATSAPP_CLOUD_ARCHIVE_BYTES } from '../src/sources/whatsapp-cloud-archive.js';
import {
  encodeWire,
  LINO_BINARY,
  LINO_TEXT,
  readWireResponse,
} from '../src/transport/lino.js';
import { startQuestionFixtureServer } from './helpers/question-fixture-server.mjs';
import {
  whatsappContactTargets,
  whatsappContactWebhookFixture,
} from '../../experiments/issue-56/question-whatsapp-links-fixture.mjs';

test('the existing CLI import stores WhatsApp Cloud messages with their exact review destinations', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ms-whatsapp-cloud-'));
  try {
    const file = join(root, 'messages.JSON');
    const directory = join(root, 'workspace');
    await writeFile(file, JSON.stringify(whatsappContactWebhookFixture()));
    const lines = [];
    assert.equal(
      await runCli(
        [
          'import',
          '--source=whatsapp',
          `--file=${file}`,
          `--store=${directory}`,
        ],
        {
          log: (line) => lines.push(line),
        }
      ),
      0
    );
    assert.deepEqual(lines, ['imported 2 messages from whatsapp']);
    const store = await openDualStore(directory, { readOnly: true });
    try {
      assert.equal(
        (await store.query((link) => link.source === 'whatsapp')).length,
        2
      );
      assert.deepEqual(
        (await store.get('msg:whatsapp:wamid.contact')).links,
        whatsappContactTargets
      );
    } finally {
      await store.close();
    }

    await truncate(file, WHATSAPP_CLOUD_ARCHIVE_BYTES + 1);
    await assert.rejects(
      runCli([
        'import',
        '--source=whatsapp',
        `--file=${file}`,
        `--store=${directory}`,
      ]),
      /exceeds 4 MiB/
    );
  } finally {
    await rm(root, { force: true, recursive: true, maxRetries: 5 });
  }
});

test('streamed WhatsApp webhook imports validate all messages before saving and never invent delivery receipts', async () => {
  const store = createMemoryStore();
  const storeDir = await mkdtemp(join(tmpdir(), 'ms-whatsapp-upload-'));
  const server = await startQuestionFixtureServer({ store, storeDir });
  const upload = (body) =>
    fetch(
      `http://127.0.0.1:${server.port}/api/archive/upload?source=whatsapp&name=event.json`,
      {
        method: 'POST',
        headers: {
          accept: LINO_TEXT,
          'content-type': 'application/octet-stream',
        },
        body,
      }
    );
  try {
    const malformed = whatsappContactWebhookFixture();
    delete malformed.entry[0].changes[0].value.messages[1].id;
    for (const invalid of ['{"entry":', JSON.stringify(malformed)]) {
      const response = await upload(invalid);
      assert.equal(response.status, 400);
      assert.match(
        (await readWireResponse(response)).error,
        /WhatsApp Business Cloud webhook JSON file/
      );
      assert.equal(
        (await store.query((link) => link.source === 'whatsapp')).length,
        0
      );
    }
    const oversized = await upload(
      Buffer.alloc(WHATSAPP_CLOUD_ARCHIVE_BYTES + 1)
    );
    assert.equal(oversized.status, 413);
    assert.match((await readWireResponse(oversized)).error, /exceeds 4 MiB/);

    const payload = whatsappContactWebhookFixture();
    const value = payload.entry[0].changes[0].value;
    const user = 'US.13491208655302741918';
    value.contacts = [{ user_id: user, profile: { name: 'Fixture contact' } }];
    const message = value.messages[1];
    delete message.from;
    message.from_user_id = user;
    const uploaded = await upload(JSON.stringify(payload));
    assert.equal(uploaded.status, 200);
    assert.equal((await readWireResponse(uploaded)).imported, 2);
    const exact = await store.get('msg:whatsapp:wamid.question');
    assert.equal(exact.sender, user);
    assert.equal(exact.chat, user);
    assert.equal(exact.senderName, 'Fixture contact');

    delete value.messages;
    value.statuses = [{ id: 'wamid.question', status: 'read' }];
    const status = await upload(JSON.stringify(payload));
    assert.equal(status.status, 200);
    assert.equal((await readWireResponse(status)).imported, 0);
    assert.deepEqual(await store.get(exact.id), exact);
  } finally {
    await server.close();
    await rm(storeDir, { force: true, recursive: true });
  }
});

test('the existing WhatsApp import API preserves a Cloud file in both Lino encodings and can replay it', async () => {
  const store = createMemoryStore();
  const server = await startQuestionFixtureServer({ store });
  try {
    const body = {
      name: 'messages.json',
      data: Buffer.from(
        JSON.stringify(whatsappContactWebhookFixture())
      ).toString('base64'),
    };
    for (const type of [LINO_TEXT, LINO_BINARY]) {
      const response = await fetch(
        `http://127.0.0.1:${server.port}/api/whatsapp/archive`,
        {
          method: 'POST',
          headers: { accept: type, 'content-type': type },
          body: encodeWire(body, type),
        }
      );
      assert.equal(response.status, 200);
      assert.equal((await readWireResponse(response)).imported, 2);
      assert.equal(
        (await store.query((link) => link.source === 'whatsapp')).length,
        2
      );
      assert.deepEqual(
        (await store.get('msg:whatsapp:wamid.contact')).links,
        whatsappContactTargets
      );
    }
  } finally {
    await server.close();
  }
});

test('a Cloud pull without an event reports that history cannot be pulled', async () => {
  const adapter = getSource('whatsapp');
  await assert.rejects(adapter.live.pullMessages(), { code: 'unsupported' });
  const store = createMemoryStore();
  const result = await pullLiveInto(store, 'whatsapp', {
    webhookPayload: whatsappContactWebhookFixture(),
  });
  assert.equal(result.imported, 2);
  assert.deepEqual(
    (await store.get('msg:whatsapp:wamid.contact')).links,
    whatsappContactTargets
  );
});
