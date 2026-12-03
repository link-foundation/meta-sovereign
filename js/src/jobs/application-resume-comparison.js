import { applicationSearchResume } from './application-resume-comparison-data.js';
import { storedResumeExport } from './resume-export-files.js';
import { verifiedTechnologyCv } from './technology-cv.js';
import { storedTechnologyCatalog } from './technology-catalog.js';
import { analyzeTechnologies } from './technology-analysis.js';
import { applicationResumeAliases } from './application-resume-aliases.js';

const resumeResults = (compare, update, comparison, aliases = comparison) => ({
  resumeComparison: compare ? comparison : null,
  resumeAliases: update ? aliases : null,
});

/** Read only the saved export selected by the original search. */
export const applicationResumeInsights = async (
  service,
  record,
  snapshot,
  signal
) => {
  const hash = applicationSearchResume(record.options);
  const compare = record.options.compareResume !== false;
  const update =
    record.options.vacancyInsights !== false &&
    record.options.updateResumeAliases !== false;
  if (!hash || (!compare && !update)) {
    return resumeResults(false, false);
  }
  const unavailable = { state: 'unavailable', hash };
  const unavailableResults = resumeResults(compare, update, unavailable);
  try {
    const { browserSlot } = record;
    const { store, artifactRoot } = service;
    const pointer = await storedResumeExport(store, browserSlot, hash);
    if (!pointer) {
      return unavailableResults;
    }
    const source = await verifiedTechnologyCv(
      { store, artifactRoot },
      { browserSlot, hash, exportId: pointer.exportId }
    );
    if (
      ['capturedAt', 'title', 'language'].some(
        (key) => pointer[key] !== source.identity[key]
      )
    ) {
      return unavailableResults;
    }
    const catalog = await storedTechnologyCatalog(store);
    const analysis = await analyzeTechnologies({
      catalog,
      vacancies: [snapshot],
      cv: source.cv,
      resume: source.identity,
      signal,
    });
    const { comparison, mentions } = analysis.vacancies[0];
    const context = {
      hash,
      resume: source.identity,
      catalogRevision: catalog.revision,
    };
    const aliases = update
      ? applicationResumeAliases({ catalog, cv: source.cv, mentions })
      : [];
    return resumeResults(
      compare,
      update,
      {
        state: 'compared',
        ...context,
        mentioned: comparison.mentioned,
        missing: comparison.missing,
        requiredMissing: comparison.requiredMissing,
        preferredMissing: comparison.preferredMissing,
      },
      aliases.length > 256
        ? unavailable
        : {
            state: aliases.length ? 'review' : 'no-changes',
            ...context,
            aliases,
          }
    );
  } catch {
    signal.throwIfAborted();
    service.trace({ event: 'application-resume-comparison-unavailable' });
    return unavailableResults;
  }
};
