import { technologyJobPairs } from './cv-technology-pairs.js';
import { verifiedTechnologyCv } from './technology-cv.js';
import { cvWorkplaceFail } from './cv-workplace-plan.js';

/** Match reviewed records using the complete bilingual exports. */
export const verifyCvWorkplaceCounterparts = async (
  options,
  english,
  russian
) => {
  if (
    english.source.identity.language !== 'en' ||
    russian.source.identity.language !== 'ru' ||
    english.recordId === russian.recordId ||
    english.source.identity.hash === russian.source.identity.hash
  ) {
    cvWorkplaceFail('conflict');
  }
  const sources = await Promise.all(
    [english, russian].map((plan) =>
      verifiedTechnologyCv(options, plan.source.identity)
    )
  );
  const { pairs } = technologyJobPairs(sources);
  if (
    !pairs.some(
      ([en, ru]) =>
        en === english.source.jobIndex && ru === russian.source.jobIndex
    )
  ) {
    cvWorkplaceFail('conflict');
  }
};
