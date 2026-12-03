import { cvTechnologyFields } from './technology-analysis.js';
import { technologyNormalizer, technologyKey } from './cv-technology-names.js';

/** A vacancy can suggest alternate spellings only for technologies already evidenced in this CV. */
export const applicationResumeAliases = ({ catalog, cv, mentions }) => {
  const names = technologyNormalizer(catalog);
  const existing = new Map();
  for (const [field, text] of cvTechnologyFields(cv)) {
    for (const { candidates, spelling } of names.scan(text, field)) {
      if (candidates.length === 1) {
        const [canonical] = candidates;
        let spellings = existing.get(canonical);
        if (!spellings) {
          spellings = new Set();
          existing.set(canonical, spellings);
        }
        spellings.add(technologyKey(spelling));
      }
    }
  }
  const alternates = [];
  for (const { candidates, spelling } of mentions) {
    const [canonical] = candidates;
    const spellings = existing.get(canonical);
    if (candidates.length !== 1 || !spellings) {
      continue;
    }
    const name = spelling.normalize('NFKC').replace(/\s+/gu, ' ').trim();
    const key = technologyKey(name);
    if (
      name.length <= 80 &&
      !spellings.has(key) &&
      names.isAlternate(names.normalize(name), canonical)
    ) {
      alternates.push({ canonical, spelling: name });
      spellings.add(key);
    }
  }
  return alternates;
};
