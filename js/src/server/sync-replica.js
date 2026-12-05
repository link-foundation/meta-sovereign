import { connectNativeWebSocket } from '../sync/websocket-client.js';
import { LINO_BINARY } from '../transport/lino.js';
import { secureSyncUrl } from '../sync/secure-url.js';

const RETRY_MS = 5000;

/** Keep one explicitly configured link to another data server. */
export const createSyncReplica = ({ peer, url, passcode, log }) => {
  let interval;
  let attempt;
  let disconnect;
  let connected = false;
  let reportedFailure = false;
  const canConnect = () => interval !== undefined && !passcode.locked();

  const connect = async () => {
    if (!canConnect() || attempt) {
      return;
    }
    const cancellation = new AbortController();
    attempt = cancellation;
    try {
      const handle = await connectNativeWebSocket({
        url: secureSyncUrl(url, 'syncPeer'),
        format: LINO_BINARY,
        signal: cancellation.signal,
      });
      if (cancellation.signal.aborted || !canConnect()) {
        handle.close();
        return;
      }
      disconnect = () => handle.close();
      const unlink = peer.connect(handle.transport);
      disconnect = () => {
        unlink();
        handle.close();
      };
      connected = true;
      reportedFailure = false;
      log?.({ level: 'info', event: 'sync_peer_connected' });
      await handle.closed;
    } catch (error) {
      if (!cancellation.signal.aborted && !reportedFailure) {
        reportedFailure = true;
        log?.({
          level: 'warn',
          event: 'sync_peer_connection_failed',
          message: error.message,
        });
      }
    } finally {
      if (attempt === cancellation) {
        stopConnection();
      }
    }
  };

  const stopConnection = () => {
    connected = false;
    attempt?.abort();
    attempt = undefined;
    disconnect?.();
    disconnect = undefined;
  };
  const offLock = passcode.onLock(stopConnection);
  const offUnlock = passcode.onUnlock(connect);
  return {
    status() {
      if (connected) {
        return 'connected';
      }
      return attempt ? 'connecting' : 'waiting';
    },
    start() {
      interval = globalThis.setInterval(() => {
        // The CLI can clear a persisted passcode from another process.
        if (passcode.locked()) {
          stopConnection();
        } else {
          connect();
        }
      }, RETRY_MS);
      interval.unref?.();
      connect();
    },
    close() {
      globalThis.clearInterval(interval);
      interval = undefined;
      offLock();
      offUnlock();
      stopConnection();
    },
  };
};
