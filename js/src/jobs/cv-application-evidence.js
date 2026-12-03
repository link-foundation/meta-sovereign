import { technologyKey, technologyNormalizer } from './cv-technology-names.js';

/** An approved change must add an exact spelling from this application's evidence. */
export const applicationBilingualChange = (review, change, evidence) => {
  if (
    review.catalog.revision !== evidence.catalogRevision ||
    !review.sources.some(({ identity }) => identity.hash === evidence.hash)
  ) {
    return false;
  }
  const names = technologyNormalizer(review.catalog);
  const mentions = (text) =>
    new Set(
      names
        .scan(text, change.field)
        .filter(({ candidates }) => candidates.length === 1)
        .map(({ candidates, spelling }) =>
          JSON.stringify([candidates[0], technologyKey(spelling)])
        )
    );
  const before = mentions(change.before);
  const after = mentions(change.after);
  return evidence.aliases.some(({ canonical, spelling }) => {
    const key = JSON.stringify([canonical, technologyKey(spelling)]);
    return after.has(key) && !before.has(key);
  });
};
