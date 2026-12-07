import { randomUUID } from 'node:crypto';

/** Bounded diagnostics for one controller, with no browser or account identifiers. */
export const traceBrowserSession = ({ page, context }) => {
  if (process.env.MS_BROWSER_LIFECYCLE_DEBUG !== '1') {
    return null;
  }
  const session = randomUUID();
  const connection = context?.browser?.() ?? context;
  const recorded = new Set();
  const record = (event) => {
    if (!recorded.has(event)) {
      recorded.add(event);
      console.error(
        JSON.stringify({ kind: 'browser-lifecycle', session, event })
      );
    }
  };
  const observations = [
    [page, 'close', () => record('page-closed')],
    [page, 'crash', () => record('page-crashed')],
    [connection, 'disconnected', () => record('browser-disconnected')],
  ];
  for (const [source, event, observe] of observations) {
    source?.on?.(event, observe);
  }
  return {
    record,
    stop() {
      for (const [source, event, observe] of observations) {
        source?.off?.(event, observe);
      }
    },
  };
};
