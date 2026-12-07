import { createServer } from 'node:http';
import { startServer } from '../../js/src/server/index.js';

/** Shared isolated review fixture; its control protocol remains local JSON. */
export const startCvReviewMcpFixture = async (
  fixture,
  { recordId, counter, available = false, cvPrepare }
) => {
  let providerReads = 0;
  let writes = 0;
  const unsubscribe = fixture.store.subscribe(({ type, link }) => {
    if (type === 'put' && link.id === recordId) {
      writes++;
    }
  });
  const server = await startServer({
    localUi: true,
    port: 0,
    tls: false,
    store: fixture.store,
    enableHandlers: false,
    enableSync: false,
    telegramAccount: false,
    log: null,
    automations: { scheduler: false },
    vacancies: {
      artifactRoot: fixture.artifactRoot,
      availability: async () => ({ available }),
      ...(cvPrepare ? { cvPrepare } : {}),
      openSession: async () => {
        providerReads++;
        throw new Error('Local CV review must use only saved evidence');
      },
    },
  });
  const stats = () => ({
    providerReads,
    [counter]: writes,
    ...fixture.calls,
    nativeProviderReads: false,
  });
  const control = createServer((_req, res) => {
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(stats()));
  });
  await new Promise((resolve) => control.listen(0, '127.0.0.1', resolve));
  console.log(
    JSON.stringify({
      pid: process.pid,
      base: `http://127.0.0.1:${server.port}`,
      control: `http://127.0.0.1:${control.address().port}`,
    })
  );
  let closing;
  const close = () =>
    (closing ??= (async () => {
      await new Promise((resolve) => control.close(resolve));
      await server.close();
      unsubscribe();
      await fixture.close();
      console.log(JSON.stringify(stats()));
    })());
  process.once('SIGTERM', close);
  process.once('SIGINT', close);
};
