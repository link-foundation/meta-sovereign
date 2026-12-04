import { cvPreparationActive } from '../jobs/cv-prepare-record.js';
import { encodeWire } from '../transport/lino.js';

/** In the foreground, report the armed draft and retain the observer until it drains. */
export const foregroundCvPreparation = async (
  service,
  input,
  log,
  operation
) => {
  let stopping;
  const stop = () => {
    stopping ??= service['cv-prepare-cancel'](input);
    void stopping.catch(() => {});
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  try {
    const result = await service[operation](input);
    if (!cvPreparationActive(result.preparation.state)) {
      return result;
    }
    log(encodeWire(result));
    return await (stopping ?? service['cv-prepare-drain'](input));
  } finally {
    process.off('SIGINT', stop);
    process.off('SIGTERM', stop);
  }
};
