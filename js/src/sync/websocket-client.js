import { syncQueue, syncWire } from './wire.js';

/** The runtime's WebSocket implementation, with no JSON fallback. */
export const connectNativeWebSocket = ({
  url,
  WebSocketImpl = globalThis.WebSocket,
  signal,
  ...options
}) => {
  const wire = syncWire(options);
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const handlers = new Set();
    const inbox = syncQueue();
    const socket = new WebSocketImpl(url, wire.protocol);
    socket.binaryType = 'arraybuffer';
    const closed = new Promise((done) => {
      socket.addEventListener('close', done, { once: true });
    });
    let settled = false;
    const cleanup = () => {
      globalThis.clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
    };
    const fail = (error) => {
      if (!settled) {
        settled = true;
        cleanup();
        reject(error);
      }
    };
    const abort = () => {
      fail(signal.reason);
      socket.close();
    };
    const timer = globalThis.setTimeout(() => {
      fail(new Error('websocket handshake timed out'));
      socket.close();
    }, 10_000);
    signal?.addEventListener('abort', abort, { once: true });
    socket.addEventListener('open', () => {
      if (settled) {
        return;
      }
      if (socket.protocol !== wire.protocol) {
        fail(new Error('websocket sync protocol was not negotiated'));
        socket.close();
        return;
      }
      settled = true;
      cleanup();
      resolve({
        transport: {
          send: (event) => {
            if (socket.readyState !== WebSocketImpl.OPEN) {
              throw new Error('websocket is closed');
            }
            socket.send(wire.encode(event));
          },
          onMessage: (handler) => {
            handlers.add(handler);
            inbox.drain(handler);
            return () => handlers.delete(handler);
          },
        },
        closed,
        close: () => {
          if (socket.readyState === WebSocketImpl.OPEN) {
            socket.close();
          }
          return closed;
        },
      });
    });
    socket.addEventListener('message', (event) => {
      let decoded;
      try {
        decoded = wire.decode(event.data);
        if (handlers.size === 0) {
          inbox.push(decoded);
        }
      } catch {
        socket.close(1003, 'invalid sync message');
        return;
      }
      for (const handler of handlers) {
        handler(decoded);
      }
    });
    socket.addEventListener('error', () =>
      fail(new Error('websocket handshake rejected'))
    );
    socket.addEventListener('close', () => {
      handlers.clear();
      inbox.clear();
      fail(new Error('websocket closed before handshake'));
    });
  });
};
