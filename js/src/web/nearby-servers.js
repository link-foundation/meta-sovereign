import { normalizeNearbyServerOrigin } from './server-origin.js';

export { normalizeNearbyServerOrigin } from './server-origin.js';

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
