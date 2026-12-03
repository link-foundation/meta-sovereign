import { applicationSearchResume } from './application-resume-comparison-data.js';
import { storedResumeExport } from './resume-export-files.js';
import { verifiedTechnologyCv } from './technology-cv.js';
import { storedTechnologyCatalog } from './technology-catalog.js';
import { analyzeTechnologies } from './technology-analysis.js';

/** Read only the saved export selected by the original search. */
export const compareApplicationResume = async (
  service,
  record,
  snapshot,
  signal
) => {
  const hash = applicationSearchResume(record.options);
  if (!hash || record.options.compareResume === false) {
    return null;
  }
  const unavailable = { state: 'unavailable', hash };
  try {
    const { browserSlot } = record;
    const { store, artifactRoot } = service;
    const pointer = await storedResumeExport(store, browserSlot, hash);
    if (!pointer) {
      return unavailable;
    }
    const source = await verifiedTechnologyCv(
      { store, artifactRoot },
      {
        browserSlot,
        hash,
        exportId: pointer.exportId,
      }
    );
    if (
      ['capturedAt', 'title', 'language'].some(
        (key) => pointer[key] !== source.identity[key]
      )
    ) {
      return unavailable;
    }
    const catalog = await storedTechnologyCatalog(store);
    const analysis = await analyzeTechnologies({
      catalog,
      vacancies: [snapshot],
      cv: source.cv,
      resume: source.identity,
      signal,
    });
    const { mentioned, missing, requiredMissing, preferredMissing } =
      analysis.vacancies[0].comparison;
    return {
      state: 'compared',
      hash,
      resume: source.identity,
      catalogRevision: catalog.revision,
      mentioned,
      missing,
      requiredMissing,
      preferredMissing,
    };
  } catch {
    signal.throwIfAborted();
    service.trace({ event: 'application-resume-comparison-unavailable' });
    return unavailable;
  }
};
