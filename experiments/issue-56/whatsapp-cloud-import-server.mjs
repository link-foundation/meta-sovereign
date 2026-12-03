import {
  questionApiLinksServer,
  serveQuestionLinkFixture,
} from './question-api-links-server.mjs';
import {
  seedWhatsappImportLinks,
  whatsappContactWebhookFixture,
} from './question-whatsapp-links-fixture.mjs';

if (process.argv.includes('--payload')) {
  console.log(JSON.stringify(whatsappContactWebhookFixture()));
} else {
  const storeDir = await mkdtemp(join(tmpdir(), 'ms-whatsapp-import-ui-'));
  const fixture = await questionApiLinksServer(seedWhatsappImportLinks, {
    storeDir,
  });
  serveQuestionLinkFixture({
    ...fixture,
    close: async () => {
      await fixture.close();
      await rm(storeDir, { recursive: true, force: true });
    },
  });
}
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
