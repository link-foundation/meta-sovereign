import { serveQuestionLinkFixture } from './question-api-links-server.mjs';
import { seedWhatsappImportLinks } from './question-whatsapp-links-fixture.mjs';
import { mockWhatsAppSender } from './whatsapp-delivery-fixture.mjs';
import {
  eventFixture,
  signedWhatsappServer,
  statusFixture,
} from './whatsapp-signed-fixture.mjs';

export const whatsappSignedBrowserFixture = async ({
  storeDir,
  mockDelivery = false,
} = {}) => {
  const store = await seedWhatsappImportLinks();
  const mocked = mockDelivery ? mockWhatsAppSender({ store }) : null;
  let sends = 0;
  const server = await signedWhatsappServer({
    store,
    storeDir,
    localUi: true,
    send:
      mocked?.send ??
      (async () => {
        sends++;
        return { status: 'failed' };
      }),
  });
  return {
    ...server,
    deliver: () => server.post(JSON.stringify(eventFixture(), null, 2)),
    sendStatus: (status) => server.post(JSON.stringify(statusFixture(status))),
    requests: mocked?.requests,
    browserSends: mocked?.browserSends,
    stats: () => ({
      sends: mocked?.requests.length ?? sends,
      liveProvider: false,
    }),
  };
};

if (process.argv.includes('--serve-whatsapp-signed')) {
  serveQuestionLinkFixture(
    await whatsappSignedBrowserFixture({
      mockDelivery: process.argv.includes('--mock-delivery'),
    })
  );
}
