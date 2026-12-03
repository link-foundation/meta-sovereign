import { vacancyRequiredLines } from './technology-mentions.js';

const categories = [
  ['english', /\bEnglish\b|английск/iu],
  [
    'commercialExperience',
    /\bcommercial experience\b|коммерческ\p{L}*\s+опыт|опыт\s+коммерческ/iu,
  ],
  [
    'education',
    /\b(?:university degree|bachelor|master.s degree)\b|высшее\s+(?:техническое\s+)?образован/iu,
  ],
  [
    'testing',
    /\b(?:automated test|unit[ -]test|integration test)|автоматиз\p{L}*\s+тест|юнит[ -]?тест|интеграцион\p{L}*\s+тест/iu,
  ],
  ['microservices', /\bmicroservice|микросервис/iu],
  ['architecture', /\b(?:system design|software architecture)\b|архитектур/iu],
  [
    'distributedSystems',
    /\bdistributed systems?\b|распредел[её]нн\p{L}*\s+систем/iu,
  ],
  [
    'algorithms',
    /\b(?:algorithms?|data structures?)\b|алгоритм|структур\p{L}*\s+данных/iu,
  ],
  [
    'leadership',
    /\b(?:team lead(?:ership)?|team management)\b|(?:руковод|управлен)\p{L}*\s+команд/iu,
  ],
  ['review', /\bcode review\b|код[ -]?ревью/iu],
  ['documentation', /\bdocumentation\b|документаци/iu],
  ['delivery', /\bCI\s*[/\\-]\s*CD\b|непрерывн\p{L}*\s+(?:интеграц|доставк)/iu],
];

const increment = (counts, key, label) => {
  const previous = counts.get(key);
  counts.set(key, {
    value: previous?.value ?? label,
    count: (previous?.count ?? 0) + 1,
  });
};
const ranked = (counts) =>
  [...counts.values()].sort(
    (a, b) => b.count - a.count || a.value.localeCompare(b.value, 'en')
  );
const normalized = (line) =>
  line.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ');

/** Count a requirement or category at most once in each saved vacancy. */
export const vacancyRequirementSummary = (vacancies, version = 2) => {
  const lines = new Map();
  const signals = new Map();
  let applied = 0;
  for (const vacancy of vacancies) {
    if (vacancy.status === 'applied') {
      applied++;
    }
    const required = vacancyRequiredLines(vacancy.description, version);
    const seen = new Set();
    for (const line of required) {
      const key = normalized(line);
      if (!seen.has(key)) {
        increment(lines, key, line);
        seen.add(key);
      }
    }
    const combined = required.join('\n');
    for (const [name, pattern] of categories) {
      if (pattern.test(combined)) {
        increment(signals, name, name);
      }
    }
  }
  return { applied, lines: ranked(lines), categories: ranked(signals) };
};
