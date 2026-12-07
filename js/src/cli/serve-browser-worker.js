import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { isIP } from 'node:net';
import { createBrowserWorkerEndpoint } from '../server/browser-worker-endpoint.js';
import { isBrowserWorkerKey } from '../transport/browser-worker-routes.js';
import { localOrSecureOrigin } from './server-lino-client.js';

const clientOrigin = (value) => {
  if (value === 'capacitor://localhost') {
    return value;
  }
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.origin === value ? value : null;
  } catch {
    return null;
  }
};

const files = async (args) => {
  if (
    ![args.cert, args['tls-key'], args['key-file']].every(
      (file) => typeof file === 'string' && file
    )
  ) {
    throw new Error('Provide --cert, --tls-key and --key-file.');
  }
  const [cert, key, keyFile] = await Promise.all([
    readFile(args.cert),
    readFile(args['tls-key']),
    readFile(args['key-file'], 'utf8'),
  ]);
  const token = keyFile.trim();
  if (!isBrowserWorkerKey(token)) {
    throw new Error(
      'The worker key file must contain 64 lowercase hexadecimal characters.'
    );
  }
  return { tls: { cert, key }, token };
};

const configure = async (args) => {
  const origin = clientOrigin(args['allow-origin']);
  const target = localOrSecureOrigin(args.target ?? 'https://127.0.0.1:8787');
  const host = args.listen ?? '127.0.0.1';
  const port = Number(args.port ?? 8790);
  if (!origin) {
    throw new Error('Provide the exact client origin with --allow-origin.');
  }
  if (
    !target ||
    !['127.0.0.1', 'localhost', '[::1]'].includes(target.hostname)
  ) {
    throw new Error(
      'The browser worker target must be an HTTP(S) loopback origin.'
    );
  }
  if (!isIP(host) || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      'Use an IP address for --listen and a port between 1 and 65535.'
    );
  }
  return { origin, target, host, port, ...(await files(args)) };
};

export const serveBrowserWorker = async (args, log) => {
  let server;
  try {
    const { host, port, ...options } = await configure(args);
    server = createBrowserWorkerEndpoint(options);
    server.listen(port, host);
    await once(server, 'listening');
    log(`Secure browser worker listening on port ${port}`);
  } catch (error) {
    server?.close();
    log(`Cannot start the browser worker. ${error.message}`);
    return 1;
  }
  await new Promise((resolve) => {
    const stop = () => {
      process.off('SIGINT', stop);
      process.off('SIGTERM', stop);
      server.close(resolve);
    };
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  });
  return 0;
};
