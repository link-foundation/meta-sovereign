import { CURRENT_SCHEMA } from '../storage/migrations/index.js';
import { createPeer, attachSyncWebSocket } from '../sync/index.js';
import { attachSignaling } from '../sync/webrtc-signaling.js';
import { secureSyncUrl } from '../sync/secure-url.js';
import { classifyOrigin, hostAllowed } from './cors.js';
import { createSyncReplica } from './sync-replica.js';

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

export const configuredSyncPeer = ({ syncPeer, enableSync = true, cloud }) => {
  if (syncPeer === null || syncPeer === undefined) {
    return null;
  }
  if (!enableSync || cloud) {
    throw new Error(
      'A sync peer requires a local data server with sync enabled'
    );
  }
  return secureSyncUrl(syncPeer, 'syncPeer');
};

// The page's live sockets: sync and WebRTC signalling (same rules as HTTP).
export const attachSockets = (
  server,
  ctx,
  store,
  { enableSync, node, later }
) => {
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
  const peer = createPeer(store, {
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
  });
  const unlink = peer.connect(wsHandle.transport);
  const replica = ctx.syncPeer
    ? createSyncReplica({
        peer,
        url: ctx.syncPeer,
        passcode: ctx.passcode,
        log: ctx.log,
      })
    : null;
  if (replica) {
    later.push(replica.start);
    ctx.syncPeerStatus = replica.status;
  }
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
  server.once('close', () => {
    unwatch();
    unlink();
    peer.stopObserving();
  });
  ctx.sync = wsHandle;
  ctx.signaling = signaling;
  return { wsHandle, signaling, replica };
};
