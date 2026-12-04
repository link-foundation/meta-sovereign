import { createServer } from 'node:http';
import { questionBrowserProbe } from './question-browser-probe.mjs';
import { vacancyBrowserFixture } from './vacancy-browser-fixture.mjs';
import { vacancyBackoffTiming } from './vacancy-search-backoff-fixture.mjs';

await questionBrowserProbe({}, async (browser) => {
  const modes = { blank: 'blank-search', backoff: 'backoff-search' };
  const mode = modes[process.argv[2]] ?? 'hydrating-search';
  const fixture = await vacancyBrowserFixture(browser, {
    searchTiming:
      mode === 'backoff-search' ? vacancyBackoffTiming() : undefined,
  });
  const stats = () => ({
    reads: fixture.records.map((record) => record.searchReads),
    requests: fixture.records.map((record) => record.searchRequests),
    ...(mode === 'backoff-search' && {
      requestTimesMs: fixture.records.map((record) => record.searchAt),
    }),
    navigation: fixture.records.map((record) => record.navigation),
    providerClicks: fixture.records.reduce(
      (sum, record) => sum + record.clicks,
      0
    ),
    closed: fixture.records.every((record) => record.closed),
    pageErrors: fixture.errors,
    liveProvider: false,
  });
  const control = createServer((_, response) => {
    response.setHeader('content-type', 'application/json');
    response.end(JSON.stringify(stats()));
  });
  try {
    await fixture.page.context().close();
    fixture.mode(mode);
    await new Promise((resolve) => control.listen(0, '127.0.0.1', resolve));
    console.log(
      JSON.stringify({
        base: fixture.base,
        control: `http://127.0.0.1:${control.address().port}`,
      })
    );
    await new Promise((resolve) => {
      process.once('SIGINT', resolve);
      process.once('SIGTERM', resolve);
    });
  } finally {
    await new Promise((resolve) => control.close(resolve));
    await fixture.close();
  }
  return { ...stats(), resourcesClosed: true };
});
