import {
  BROWSER_ANSWER_PATH,
  browserAnswerAction,
  isBrowserWorkerKey,
} from '../transport/browser-worker-routes.js';
import { workspaceName } from './cloud-workspace.js';
import { createBrowserLinoFetch } from './connection-prefs.js';
import { normalizeServerOrigin } from './discover.js';
import { questionBrowserApi } from './question-browser-api.js';

export const BROWSER_WORKER_KEY = 'metaSovereign.browserWorker';
const errorWithCode = (code) => Object.assign(new Error(code), { code });

const validBinding = (binding) => {
  const origin = normalizeServerOrigin(binding?.origin);
  return origin?.startsWith('https://') && isBrowserWorkerKey(binding?.key)
    ? { origin, key: binding.key }
    : null;
};

const storedBinding = () => {
  try {
    return validBinding(
      JSON.parse(globalThis.sessionStorage.getItem(BROWSER_WORKER_KEY))
    );
  } catch {
    return null;
  }
};

export const createBrowserWorkerConnection = (
  { origin, key },
  fetchImpl = (...args) => globalThis.fetch(...args)
) => {
  const request = createBrowserLinoFetch(fetchImpl);
  const subscribers = new Set();
  const exchange = async (method, path, body, signal) => {
    if (
      (method === 'GET' && path !== BROWSER_ANSWER_PATH) ||
      (method === 'POST' && !browserAnswerAction(path))
    ) {
      throw errorWithCode('worker-route-unavailable');
    }
    const response = await request(new URL(path, origin), {
      method,
      signal,
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      headers: {
        authorization: `Bearer ${key}`,
        ...(method === 'POST' ? { 'content-type': 'application/json' } : {}),
      },
      body: method === 'POST' ? JSON.stringify(body) : undefined,
    });
    const answer = await response.json();
    if (!answer || typeof answer !== 'object' || Array.isArray(answer)) {
      throw errorWithCode('worker-response-unconfirmed');
    }
    return { answer, response };
  };
  const disconnect = () => {
    for (const subscriber of subscribers) {
      subscriber();
    }
  };
  const capabilities = async () => {
    const { answer, response } = await exchange(
      'GET',
      BROWSER_ANSWER_PATH,
      undefined,
      globalThis.AbortSignal.timeout(8_000)
    );
    if (!response.ok) {
      throw errorWithCode(
        response.status === 401 ? 'keyRejected' : 'unreachable'
      );
    }
    return answer;
  };
  const api = questionBrowserApi({
    remote: {
      get: async () => {
        try {
          return await capabilities();
        } catch (error) {
          disconnect();
          throw error;
        }
      },
      report: async (path, body) => {
        try {
          const { answer, response } = await exchange(
            'POST',
            path,
            body,
            globalThis.AbortSignal.timeout(125_000)
          );
          if ([401, 403, 404, 423, 502].includes(response.status)) {
            disconnect();
          }
          return { ...answer, httpStatus: response.status };
        } catch {
          disconnect();
          throw errorWithCode('worker-response-unconfirmed');
        }
      },
    },
  });
  return {
    origin,
    api,
    subscribe(listener) {
      subscribers.add(listener);
      return () => subscribers.delete(listener);
    },
  };
};

const binding =
  globalThis.document && !workspaceName() ? storedBinding() : null;
export const browserWorker = binding
  ? createBrowserWorkerConnection(binding)
  : null;

export const connectBrowserWorker = async (input) => {
  const next = validBinding(input);
  if (!next) {
    throw errorWithCode('invalid');
  }
  let caps;
  try {
    caps =
      await createBrowserWorkerConnection(next).api.browserAnswerCapabilities();
  } catch (error) {
    throw errorWithCode(
      error.code === 'keyRejected' ? error.code : 'unreachable'
    );
  }
  try {
    globalThis.sessionStorage.setItem(BROWSER_WORKER_KEY, JSON.stringify(next));
  } catch {
    throw errorWithCode('storageFailed');
  }
  return caps;
};

export const disconnectBrowserWorker = () => {
  try {
    globalThis.sessionStorage.removeItem(BROWSER_WORKER_KEY);
  } catch {
    throw errorWithCode('storageFailed');
  }
};
