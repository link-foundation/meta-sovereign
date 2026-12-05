/** Foreground ownership lasts through collection; signals stop and drain its lane. */
export const foregroundVacancyDiscovery = async (
  service,
  input,
  log,
  signal
) => {
  let cancelling;
  const stop = () => {
    cancelling ??= service['discovery-stop'](input);
    cancelling.catch(() => {});
  };
  if (signal?.aborted) {
    return service['discovery-status'](input);
  }
  if (signal) {
    signal.addEventListener('abort', stop, { once: true });
  } else {
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  }
  try {
    log(await service['discovery-start']({ ...input, confirm: true }));
    await service['discovery-drain'](input);
    await cancelling;
    return service['discovery-status'](input);
  } finally {
    if (signal) {
      signal.removeEventListener('abort', stop);
    } else {
      process.off('SIGINT', stop);
      process.off('SIGTERM', stop);
    }
    await cancelling;
  }
};
