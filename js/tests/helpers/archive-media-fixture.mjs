import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createMemoryStore } from '../../src/storage/universal.js';
import { buildMessageLink } from '../../src/sources/link.js';
import { stampSourceLink } from '../../src/sources/index.js';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64'
);
const PDF = Buffer.from('%PDF-1.4 fake pdf bytes'.padEnd(3 * 1024, ' '));
const NOTES = Buffer.from('Archive notes');
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');

export const makeArchiveMediaFixture = async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ms-e2e-archive-media-'));
  await mkdir(path.join(dir, 'media', 'facebook'), { recursive: true });
  const keep = async (bytes, ext) => {
    const hash = sha(bytes);
    await writeFile(
      path.join(dir, 'media', 'facebook', `${hash}${ext}`),
      bytes
    );
    return hash;
  };
  const pngHash = await keep(PNG, '.png');
  const pdfHash = await keep(PDF, '.pdf');
  const notesHash = await keep(NOTES, '.txt');

  const message = (n, body, extra) =>
    stampSourceLink(
      buildMessageLink({
        source: 'facebook',
        externalId: `m${n}`,
        sender: 'anna',
        senderName: 'Anna',
        chat: 'thread1',
        chatName: 'Anna',
        chatType: 'private',
        body,
        timestamp: `2026-01-05T10:0${n}:00.000Z`,
        ...extra,
      }),
      'facebook'
    );

  const store = createMemoryStore();
  await store.put(
    message(1, 'look at this', {
      attachments: [
        {
          kind: 'photo',
          name: 'cat.png',
          path: `media/facebook/${pngHash}.png`,
          sha256: pngHash,
          size: PNG.length,
        },
      ],
      reactions: [{ emoji: '👍', count: 2, by: ['Anna', 'Bob'] }],
    })
  );
  await store.put(
    message(2, 'the plan', {
      attachments: [
        {
          kind: 'file',
          name: 'plan.pdf',
          path: `media/facebook/${pdfHash}.pdf`,
          sha256: pdfHash,
          size: 3 * 1024,
        },
      ],
    })
  );
  await store.put(
    message(3, 'and this one', {
      attachments: [{ kind: 'photo', name: 'lost.jpg' }],
    })
  );
  await store.put(
    message(4, 'the notes', {
      attachments: [
        {
          kind: 'file',
          name: 'notes.txt',
          path: `media/facebook/${notesHash}.txt`,
          sha256: notesHash,
          size: NOTES.length,
        },
      ],
    })
  );
  return { dir, store, pngHash };
};
