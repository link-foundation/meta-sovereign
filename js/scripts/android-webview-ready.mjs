import { setTimeout as delay } from 'node:timers/promises';

import { verifyAndroidDocumentExport } from './android-document-export-smoke.mjs';

const { AbortSignal, WebSocket } = globalThis;
const port = Number(process.argv[2]);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('Expected the port assigned by the emulator forwarding rule');
}

const host = `127.0.0.1:${port}`;
const deadline = AbortSignal.timeout(30_000);
const isAppPage = ({ type, url }) =>
  type === 'page' && /^https:\/\/localhost\/(?:[?#]|$)/.test(url);
const readyExpression = `Boolean(
  document.querySelector('.app-shell [data-view]') &&
  document.querySelector('.web-mode-banner[data-runtime=capacitor]')
)`;

const evaluate = async (target, expression, signal) => {
  // Use only the forwarded port and the target path returned by this process.
  const { pathname } = new URL(target.webSocketDebuggerUrl);
  if (!pathname.startsWith('/devtools/page/')) {
    throw new Error('Android WebView returned an unexpected debugger path');
  }
  signal.throwIfAborted();
  const socket = new WebSocket(`ws://${host}${pathname}`);
  let onAbort;
  try {
    return await new Promise((resolve, reject) => {
      onAbort = () => reject(signal.reason);
      signal.addEventListener('abort', onAbort, { once: true });
      socket.addEventListener(
        'error',
        () => reject(new Error('WebView connection failed')),
        { once: true }
      );
      socket.addEventListener(
        'open',
        () => {
          socket.send(
            JSON.stringify({
              id: 1,
              method: 'Runtime.evaluate',
              params: {
                expression,
                awaitPromise: true,
                returnByValue: true,
              },
            })
          );
        },
        { once: true }
      );
      socket.addEventListener('message', ({ data }) => {
        const reply = JSON.parse(data);
        if (reply.id === 1) {
          if (reply.result?.exceptionDetails) {
            reject(
              new Error(
                reply.result.result?.description || 'WebView evaluation failed'
              )
            );
          } else if (reply.error) {
            reject(new Error('WebView rejected evaluation'));
          } else {
            resolve(reply.result?.result?.value);
          }
        }
      });
    });
  } finally {
    signal.removeEventListener('abort', onAbort);
    socket.close();
  }
};

const waitForAppPage = async () => {
  for (;;) {
    deadline.throwIfAborted();
    const signal = AbortSignal.any([deadline, AbortSignal.timeout(1500)]);
    const targets = await fetch(`http://${host}/json/list`, { signal })
      .then((response) => response.json())
      .catch(() => []);
    const target = Array.isArray(targets) && targets.find(isAppPage);
    if (target) {
      const probe = AbortSignal.any([deadline, AbortSignal.timeout(1500)]);
      const ready = await evaluate(target, readyExpression, probe).catch(
        () => false
      );
      if (ready) {
        return target;
      }
    }
    await delay(400, undefined, { signal: deadline });
  }
};

const target = await waitForAppPage().catch((error) => {
  throw new Error(
    'Android WebView did not render the offline application and server recovery controls',
    { cause: error }
  );
});
console.log(
  'Android WebView rendered the offline application and server recovery controls.'
);
const screenshot = process.argv[3];
if (screenshot) {
  await verifyAndroidDocumentExport(
    (expression, signal) => evaluate(target, expression, signal),
    screenshot
  );
}
