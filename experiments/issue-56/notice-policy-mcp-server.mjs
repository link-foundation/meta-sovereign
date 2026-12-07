// Lightweight UI-only fixture. Native delivery is verified by the separate
// browser probe; this server exposes no real account or provider browser.
import { startServer } from '../../js/src/server/index.js';
import { listOutbox } from '../../js/src/automation/outbox.js';
import { saveAnswerRule } from '../../js/src/automation/question-store.js';
import {
  noticePolicyFixture,
  noticeSnapshot,
} from './notice-policy-fixture.mjs';
import {
  seedQuestionBrowserChat,
  seedQuestionBrowserRead,
} from './question-browser-fixture.mjs';
import { createServer } from 'node:http';
import { activeReview, recognizedNoticeRule } from './notice-fixture.mjs';

const linked = process.env.NOTICE_LINK_MCP === '1';
const recognized = process.env.NOTICE_RECOGNIZED_MCP === '1';
const conditional = process.env.NOTICE_CONDITIONAL_MCP === '1';
const withOutbox = linked || recognized || conditional;
const env = await noticePolicyFixture({
  ...(linked && { notices: { acknowledgements: 'reply' } }),
  ...(recognized && { body: activeReview }),
  ...(conditional && {
    body: 'We cannot move forward without your portfolio.',
    notices: { rejections: 'reply', rejectionReply: 'May I ask why?' },
  }),
});
if (recognized) {
  await saveAnswerRule(env.store, recognizedNoticeRule());
}
if (linked) {
  env.state.rows.at(-1).links = ['https://example.test/next'];
  env.state.snapshot = noticeSnapshot(env.state.rows);
}
await seedQuestionBrowserChat(env);
const server = await startServer({
  store: env.store,
  port: 0,
  localUi: true,
  enableSync: false,
  enableHandlers: false,
  telegramAccount: false,
  automations: { scheduler: false, send: env.send },
  log: null,
});
const control = createServer(async (req, res) => {
  if (req.url === '/unread') {
    await seedQuestionBrowserRead(env.store);
  }
  res.setHeader('content-type', 'application/json');
  res.end(
    JSON.stringify({
      opens: env.state.opens,
      sends: env.state.sends.length,
      ...(withOutbox && { outbox: (await listOutbox(env.store)).length }),
    })
  );
});
await new Promise((resolve) => control.listen(0, '127.0.0.1', resolve));
console.log(
  JSON.stringify({
    base: `http://127.0.0.1:${server.port}`,
    control: `http://127.0.0.1:${control.address().port}`,
    ...(withOutbox && { pid: process.pid }),
    ...(conditional && { conditional }),
    nativeProvider: false,
  })
);
let closing;
const close = () =>
  (closing ??= (async () => {
    await new Promise((resolve) => control.close(resolve));
    await server.close();
    await env.browser.close();
    if (withOutbox) {
      console.log(
        JSON.stringify({ resourcesClosed: true, liveProvider: false })
      );
    }
  })());
process.once('SIGINT', close);
process.once('SIGTERM', close);
