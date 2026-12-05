export const secureSyncUrl = (value, option) => {
  const url = URL.parse(value);
  if (!url || url.protocol !== 'wss:' || url.href !== `${url.origin}/ws`) {
    throw new Error(`Use ${option}=wss://hostname[:port]/ws for secure sync`);
  }
  if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0') {
    throw new Error('Secure sync requires TLS certificate verification');
  }
  return url.href;
};
