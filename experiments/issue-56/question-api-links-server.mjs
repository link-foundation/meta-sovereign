import { startQuestionFixtureServer } from '../../js/tests/helpers/question-fixture-server.mjs';
import {
  seedApiContactStore,
  seedApiLinkStore,
} from './question-api-links-fixture.mjs';
import { seedTelegramButtonStore } from './question-telegram-buttons-fixture.mjs';
import {
  seedTelegramDesktopRichStore,
  seedTelegramInlineStore,
  seedTelegramMapStore,
  seedTelegramRichStore,
} from './question-telegram-rich-fixture.mjs';

export const questionApiLinksServer = async (
  seedStore = seedApiLinkStore,
  { storeDir } = {}
) => {
  const store = await seedStore();
  const sends = [];
  const server = await startQuestionFixtureServer(
    {
      store,
      storeDir,
      send: async (draft) => {
        sends.push(draft);
        return { status: 'sent', messageId: '2' };
      },
    },
    true
  );
  return {
    base: `http://127.0.0.1:${server.port}`,
    close: () => server.close(),
    stats: () => ({ sends: sends.length, liveProvider: false }),
  };
};

export const serveQuestionLinkFixture = (fixture) => {
  let closing;
  const close = () =>
    (closing ??= (async () => {
      const stats = await fixture.stats();
      await fixture.close();
      console.log(JSON.stringify({ ...stats, resourcesClosed: true }));
    })());
  process.once('SIGTERM', close);
  process.once('SIGINT', close);
  console.log(
    JSON.stringify({
      base: fixture.base,
      pid: process.pid,
      liveProvider: false,
    })
  );
};

if (process.argv.includes('--serve') && !process.argv.includes('--email')) {
  const seeds = {
    '--telegram-buttons': seedTelegramButtonStore,
    '--telegram-contact': seedApiContactStore,
    '--telegram-desktop-rich': seedTelegramDesktopRichStore,
    '--telegram-rich': seedTelegramRichStore,
    '--telegram-rich-inline': seedTelegramInlineStore,
    '--telegram-map': seedTelegramMapStore,
  };
  const flag = Object.keys(seeds).find((key) => process.argv.includes(key));
  const seed = seeds[flag] ?? seedApiLinkStore;
  serveQuestionLinkFixture(await questionApiLinksServer(seed));
}
