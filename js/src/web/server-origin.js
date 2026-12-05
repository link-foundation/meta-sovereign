export const normalizeServerOrigin = (value) => {
  const address = typeof value === 'string' ? value.trim() : '';
  if (!/^https?:\/\/[^/\\?#@\s]+\/?$/i.test(address)) {
    return null;
  }
  try {
    return new URL(address).origin;
  } catch {
    return null;
  }
};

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
