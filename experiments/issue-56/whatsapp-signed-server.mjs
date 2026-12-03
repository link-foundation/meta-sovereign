import { serveQuestionLinkFixture } from './question-api-links-server.mjs';
import { seedWhatsappImportLinks } from './question-whatsapp-links-fixture.mjs';
import {
  eventFixture,
  signedWhatsappServer,
} from './whatsapp-signed-fixture.mjs';

export const whatsappSignedBrowserFixture = async ({ storeDir } = {}) => {
  const store = await seedWhatsappImportLinks();
  let sends = 0;
  const server = await signedWhatsappServer({
    store,
    storeDir,
    localUi: true,
    send: async () => {
      sends++;
      return { status: 'failed' };
    },
  });
  return {
    ...server,
    deliver: () => server.post(JSON.stringify(eventFixture(), null, 2)),
    stats: () => ({ sends, liveProvider: false }),
  };
};

if (process.argv.includes('--serve-whatsapp-signed')) {
  serveQuestionLinkFixture(await whatsappSignedBrowserFixture());
}
