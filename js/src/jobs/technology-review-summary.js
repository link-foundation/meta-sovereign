const addVacancy = (counts, observations) => {
  const seen = new Set();
  for (const observation of observations) {
    const key = JSON.stringify(observation);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    const previous = counts.get(key);
    counts.set(key, { ...observation, count: (previous?.count ?? 0) + 1 });
  }
};

const ranked = (counts) =>
  [...counts.values()].sort(
    (a, b) =>
      b.count - a.count ||
      (a.spelling ?? a.canonical).localeCompare(b.spelling ?? b.canonical, 'en')
  );

/** Aggregate recorded observations without treating ambiguous names as matches. */
export const technologyReviewSummary = (vacancies) => {
  const missing = new Map();
  const aliasSuggestions = new Map();
  const spellingSuggestions = new Map();
  const ambiguous = new Map();
  for (const { comparison, mentions } of vacancies) {
    addVacancy(
      missing,
      comparison.missing.map((canonical) => ({ canonical }))
    );
    addVacancy(
      aliasSuggestions,
      comparison.aliasSuggestions.map(({ spelling, canonical }) => ({
        spelling,
        canonical,
      }))
    );
    addVacancy(
      spellingSuggestions,
      comparison.spellingSuggestions.map(candidateObservation)
    );
    addVacancy(
      ambiguous,
      mentions
        .filter(({ candidates }) => candidates.length > 1)
        .map(candidateObservation)
    );
  }
  return {
    missing: ranked(missing),
    aliasSuggestions: ranked(aliasSuggestions),
    spellingSuggestions: ranked(spellingSuggestions),
    ambiguous: ranked(ambiguous),
  };
};

const candidateObservation = ({ spelling, candidates }) => ({
  spelling,
  candidates: [...new Set(candidates)].sort((a, b) => a.localeCompare(b, 'en')),
});
