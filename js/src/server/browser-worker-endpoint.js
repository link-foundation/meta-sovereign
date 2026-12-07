import { timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:https';
import {
  BROWSER_ANSWER_PATH,
  browserAnswerAction,
  isBrowserWorkerKey,
} from '../transport/browser-worker-routes.js';
import { encodeWire, readWireResponse } from '../transport/lino.js';
import { bindWire, requestWireFailure } from './wire.js';
import { bodyFailure, fail, json, readBody } from './util.js';

const isAllowedRoute = (method, path) =>
  (method === 'GET' && path === BROWSER_ANSWER_PATH) ||
  (method === 'POST' && browserAnswerAction(path) !== null);

const preflight = (req, res) => {
  const requestedHeaders = (req.headers['access-control-request-headers'] ?? '')
    .toLowerCase()
    .split(',')
    .map((header) => header.trim())
    .filter(Boolean);
  if (
    !isAllowedRoute(req.headers['access-control-request-method'], req.url) ||
    requestedHeaders.some(
      (header) => header !== 'authorization' && header !== 'content-type'
    )
  ) {
    return fail(res, 403, 'worker-preflight-refused');
  }
  res.writeHead(204, {
    'access-control-allow-methods': 'GET, POST',
    'access-control-allow-headers': 'authorization, content-type',
    ...(req.headers['access-control-request-private-network'] === 'true'
      ? { 'access-control-allow-private-network': 'true' }
      : {}),
  });
  res.end();
};

const forward = async (req, res, target, request) => {
  const type = req.lino.type;
  const payload = req.method === 'POST' ? await readBody(req) : undefined;
  const result = await request(new URL(req.url, target), {
    method: req.method,
    headers: {
      accept: type,
      ...(payload === undefined ? {} : { 'content-type': type }),
    },
    body: payload === undefined ? undefined : encodeWire(payload, type),
    redirect: 'error',
    signal: globalThis.AbortSignal.timeout(120_000),
  });
  const answer = await readWireResponse(result);
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) {
    return fail(res, 502, 'worker-response-unconfirmed');
  }
  return json(res, result.status, answer);
};

const authorized = (header, expected) =>
  typeof header === 'string' &&
  header.startsWith('Bearer ') &&
  isBrowserWorkerKey(header.slice(7)) &&
  timingSafeEqual(Buffer.from(header.slice(7)), expected);

export const createBrowserWorkerEndpoint = ({
  origin,
  token,
  target,
  tls,
  request = globalThis.fetch,
}) => {
  if (!isBrowserWorkerKey(token) || !origin || !tls?.cert || !tls?.key) {
    throw new Error(
      'The browser worker requires a client origin, key and TLS certificate'
    );
  }
  const expected = Buffer.from(token);
  return createServer(tls, async (req, res) => {
    bindWire(req, res);
    res.setHeader(
      'vary',
      'Origin, Access-Control-Request-Method, Access-Control-Request-Headers, Access-Control-Request-Private-Network'
    );
    res.setHeader('cache-control', 'no-store');
    if (req.headers.origin !== undefined && req.headers.origin !== origin) {
      return fail(res, 403, 'worker-origin-refused');
    }
    if (req.headers.origin === origin) {
      res.setHeader('access-control-allow-origin', origin);
      if (req.method === 'OPTIONS') {
        return preflight(req, res);
      }
    }
    if (!isAllowedRoute(req.method, req.url)) {
      return fail(res, 404, 'worker-route-unavailable');
    }
    if (!authorized(req.headers.authorization, expected)) {
      return fail(res, 401, 'worker-key-required');
    }
    const policyFailure = requestWireFailure(req);
    if (policyFailure || !req.lino.type) {
      return fail(res, ...(policyFailure ?? [406, 'not-acceptable']));
    }
    try {
      return await forward(req, res, target, request);
    } catch (error) {
      const bodyError = bodyFailure(error);
      return bodyError
        ? json(res, ...bodyError)
        : fail(res, 502, 'worker-response-unconfirmed');
    }
  });
};
