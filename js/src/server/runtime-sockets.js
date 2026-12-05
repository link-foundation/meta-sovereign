import { CURRENT_SCHEMA } from '../storage/migrations/index.js';
import { createPeer, attachSyncWebSocket } from '../sync/index.js';
import { attachSignaling } from '../sync/webrtc-signaling.js';
import { classifyOrigin, hostAllowed } from './cors.js';

// Same rule as HTTP: no sockets for pages on other websites, none while
// locked (R-Y183).
// Nor for a Host that is not this server's own (DNS rebinding, R-Z1).
const localSocketAllowed = (ctx, req) =>
  hostAllowed(req, ctx.port) &&
  classifyOrigin(req, ctx.allowOrigins) !== 'denied' &&
  (!ctx.tls ||
    req.socket?.encrypted ||
    classifyOrigin(req, ctx.allowOrigins) === 'allowed');

const socketAllowed = (ctx) => (req) =>
  !ctx.passcode.locked() &&
  (ctx.cloud
    ? ctx.cloud.socketAuthorized.has(req)
    : localSocketAllowed(ctx, req));

// The page's live sockets: sync and WebRTC signalling (same rules as HTTP).
export const attachSockets = (server, ctx, store, { enableSync, node }) => {
  if (!enableSync) {
    return { wsHandle: null, signaling: null };
  }
  const originAllowed = socketAllowed(ctx);
  const verifyOrigin = (req) =>
    server.requestGate.authorize(req) && originAllowed(req);
  const canOpen = () => !ctx.passcode.locked();
  const wsHandle = attachSyncWebSocket(server, {
    path: '/ws',
    verifyOrigin,
    canOpen,
    jsonCompatibility: ctx.jsonCompatibility,
  });
  // Peers of another data schema are refused, with a log line (R-Z17).
  createPeer(store, {
    node,
    schemaVersion: CURRENT_SCHEMA,
    hub: true,
    onMismatch: (error) =>
      ctx.log?.({
        level: 'warn',
        event: 'schema_mismatch',
        local: error.local,
        remote: error.remote,
        message: error.message,
      }),
  }).connect(wsHandle.transport);
  const signaling = attachSignaling(server, {
    path: '/rtc',
    verifyOrigin,
    canOpen,
    jsonCompatibility: ctx.jsonCompatibility,
  });
  const unwatch = ctx.passcode.onLock(() => {
    wsHandle.disconnectClients();
    signaling.disconnectClients();
  });
  server.once('close', unwatch);
  ctx.sync = wsHandle;
  ctx.signaling = signaling;
  return { wsHandle, signaling };
};
