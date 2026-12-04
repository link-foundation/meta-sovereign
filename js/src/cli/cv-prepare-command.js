import { cvPreparationActive } from '../jobs/cv-prepare-record.js';
import { encodeWire } from '../transport/lino.js';

/** In the foreground, report the armed draft and retain the observer until it drains. */
export const foregroundCvPreparation = async (
  service,
  input,
  log,
  operation
) => {
  let stoppingPreparation;
  let stoppingExport;
  let exportRequest;
  const stop = () => {
    const stopping = exportRequest
      ? (stoppingExport ??= service['resume-export-cancel'](exportRequest))
      : (stoppingPreparation ??= service['cv-prepare-cancel'](input));
    void stopping.catch(() => {});
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  try {
    let result = await service[operation](input);
    if (cvPreparationActive(result.preparation.state)) {
      log(encodeWire(result));
      result = await (stoppingPreparation ??
        service['cv-prepare-drain'](input));
    }
    if (result.preparation.refreshExport?.state !== 'started') {
      return result;
    }
    exportRequest = { requestId: result.preparation.refreshExportId };
    if (stoppingPreparation) {
      stop();
    }
    const exportJob = await (stoppingExport ??
      service['resume-export-drain'](exportRequest));
    return { ...result, exportJob };
  } finally {
    process.off('SIGINT', stop);
    process.off('SIGTERM', stop);
  }
};
