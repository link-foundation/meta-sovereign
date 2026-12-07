import net from 'node:net';
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { prepareBrowserExecutable } from '../browser/preparation.js';
import {
  createPersistentClose,
  persistentProcessOwner,
} from './persistent-process.js';

/** The SDK validates the saved profile/port/browser identity before reuse. */
const debuggingPort = async (profileDir) => {
  const saved = await fs
    .readFile(path.join(profileDir, '.browser-commander-session.json'), 'utf8')
    .then(JSON.parse)
    .catch((error) => {
      if (error.code === 'ENOENT') {
        return null;
      }
      throw error;
    });
  if (saved) {
    if (
      !Number.isInteger(saved.remoteDebuggingPort) ||
      saved.remoteDebuggingPort < 1 ||
      saved.remoteDebuggingPort > 65535
    ) {
      throw new Error('Invalid saved form browser port.');
    }
    return saved.remoteDebuggingPort;
  }
  const server = net.createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return port;
};

export const launchPersistentBrowser = async ({
  bc,
  profileDir,
  idleMs,
  prepare = prepareBrowserExecutable,
  ...options
}) => {
  if (!options.targetId) {
    await prepare({ signal: options.signal });
  }
  options.signal?.throwIfAborted();
  const session = await bc.connectOrLaunch({
    ...options,
    engine: 'playwright',
    userDataDir: profileDir,
    remoteDebuggingPort: await debuggingPort(profileDir),
    ...(idleMs === undefined ? {} : { idleTimeoutMs: idleMs }),
  });
  let close = () => session.close();
  const releaseOnOpenFailure = () =>
    session.reused ? session.detach() : close();
  try {
    const owner = await persistentProcessOwner(session, profileDir);
    close = createPersistentClose(session, owner);
    const cdp = await session.page.context().newCDPSession(session.page);
    let targetId;
    let headless;
    try {
      ({
        targetInfo: { targetId },
      } = await cdp.send('Target.getTargetInfo'));
      // Reconnecting keeps the original Chromium process and its launch mode.
      // Read the browser's own version independent of the current document.
      if (session.reused && typeof options.headless === 'boolean') {
        const { userAgent } = await cdp.send('Browser.getVersion');
        headless = /\bHeadlessChrome\//.test(userAgent);
      }
    } finally {
      await cdp.detach();
    }
    return {
      context: session.browser,
      page: session.page,
      headless,
      reused: session.reused,
      persistent: { endpoint: session.cdpEndpoint, targetId, profileDir },
      detach: () => session.detach(),
      releaseOnOpenFailure,
      close,
    };
  } catch (error) {
    await releaseOnOpenFailure();
    throw error;
  }
};
