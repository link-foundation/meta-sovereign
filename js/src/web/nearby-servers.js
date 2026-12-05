import { normalizeServerOrigin } from './discover.js';

const localHostname = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+local$/i;

export const normalizeNearbyServerOrigin = (address) => {
  const origin =
    typeof address === 'string' && address.length <= 253
      ? normalizeServerOrigin(address)
      : null;
  if (!origin) {
    return null;
  }
  const { protocol, hostname } = new URL(origin);
  return protocol === 'https:' && localHostname.test(hostname) ? origin : null;
};

export const nearbyServerBrowser = (
  capacitor = globalThis.Capacitor,
  shell = globalThis.metaSovereignShell
) => {
  const plugin = capacitor?.Plugins?.MetaSovereignNearbyServers;
  const browse =
    shell?.platform === 'electron' &&
    typeof shell.browseNearbyServers === 'function'
      ? () => shell.browseNearbyServers()
      : typeof plugin?.browse === 'function'
        ? () => plugin.browse()
        : null;
  if (!browse) {
    return null;
  }
  return async () => {
    const result = await browse();
    if (!Array.isArray(result?.origins)) {
      throw new Error('Nearby server search returned an invalid response');
    }
    const discovered = new Set();
    for (const address of result.origins.slice(0, 32)) {
      const origin = normalizeNearbyServerOrigin(address);
      if (origin) {
        discovered.add(origin);
      }
    }
    return [...discovered].sort();
  };
};
