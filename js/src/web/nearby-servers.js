import { normalizeServerOrigin } from './discover.js';

const localHostname = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+local$/i;

export const nearbyServerBrowser = (capacitor = globalThis.Capacitor) => {
  const plugin = capacitor?.Plugins?.MetaSovereignNearbyServers;
  if (typeof plugin?.browse !== 'function') {
    return null;
  }
  return async () => {
    const result = await plugin.browse();
    if (!Array.isArray(result?.origins)) {
      throw new Error('Nearby server search returned an invalid response');
    }
    const discovered = new Set();
    for (const address of result.origins.slice(0, 32)) {
      const origin =
        typeof address === 'string' && address.length <= 253
          ? normalizeServerOrigin(address)
          : null;
      if (!origin) {
        continue;
      }
      const { protocol, hostname } = new URL(origin);
      if (protocol === 'https:' && localHostname.test(hostname)) {
        discovered.add(origin);
      }
    }
    return [...discovered].sort();
  };
};
