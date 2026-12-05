import {
  salaryBasis,
  salaryPeriod,
  salaryCurrencies,
  stripSalaryCurrencies,
  unknownSalaryCurrency,
} from './salary-question.js';

const scale = (value) =>
  /^(?:млн|million|m|м)/iu.test(value) ? 1000000 : 1000;
const number = (value) => {
  const raw = value.replaceAll(/[ \u00a0\u202f]/gu, '');
  return Number(
    /^\d{1,3}(?:[.,]\d{3})+$/u.test(raw)
      ? raw.replaceAll(/[.,]/gu, '')
      : raw.replace(',', '.')
  );
};
const amountParts = (text) => [
  ...text.matchAll(
    /(\d+(?:[ \u00a0\u202f]\d{3})*(?:[.,]\d+)*)(?:\s*(тыс\.?|млн\.?|million|thousand|[kкmм])(?!\p{L}))?/giu
  ),
];
const amountValues = (parts) => {
  const scales = new Set(
    parts.filter((part) => part[2]).map((part) => scale(part[2]))
  );
  const common = scales.size === 1 ? [...scales][0] : 1;
  return parts.map((part) => {
    const value = number(part[1]);
    return value * (part[2] ? scale(part[2]) : value < 1000 ? common : 1);
  });
};
export const salaryAmounts = (text) =>
  typeof text === 'string' && text.length <= 2000
    ? amountValues(amountParts(text)).filter(Number.isFinite)
    : [];
const boundary = (label, value) => {
  // Russian gross qualifiers use the same word as an inclusive ceiling.
  const text = label.replace(
    /(?<!\p{L})до\s+(?:вычета|уплаты|налог\p{L}*|ндфл)(?!\p{L})/giu,
    ''
  );
  if (
    /(?:>=|≥)|(?<!\p{L})(?:from|at\s+least|no\s+(?:less|lower)\s+than|от|не\s+(?:менее|меньше|ниже)|(?:or|and)\s+(?:more|above)|(?:и|или)\s+(?:более|выше))(?!\p{L})/iu.test(
      text
    )
  ) {
    return { low: value, high: Infinity };
  }
  if (
    /(?:<=|≤)|(?<!\p{L})(?:up\s+to|at\s+most|no\s+(?:more|higher)\s+than|to|до|не\s+(?:более|больше|выше)|(?:or|and)\s+(?:less|below)|(?:и|или)\s+(?:менее|ниже))(?!\p{L})/iu.test(
      text
    )
  ) {
    return { low: 0, high: value };
  }
  if (
    />|(?<!\p{L})(?:over|above|more\s+than|свыше|более|больше|выше)(?!\p{L})/iu.test(
      text
    )
  ) {
    return { low: value, high: Infinity, lowOpen: true };
  }
  if (
    /<|(?<!\p{L})(?:under|below|less\s+than|менее|меньше|ниже)(?!\p{L})/iu.test(
      text
    )
  ) {
    return { low: 0, high: value, highOpen: true };
  }
  return null;
};
const rangeSeparator = (text, parts, prefix, config) => {
  const firstEnd = parts[0].index + parts[0][0].length;
  const separator = stripSalaryCurrencies(
    text.slice(firstEnd, parts[1].index),
    config
  )
    .replaceAll('.', ' ')
    .trim();
  return (
    /^(?:[-–—−]|до|to)$/iu.test(separator) ||
    (/^(?:and|и)$/iu.test(separator) &&
      /(?:\bbetween|между)\s*$/iu.test(prefix))
  );
};
const range = (text, config) => {
  if (
    /(?<!\p{L})(?:not|except|excluding|кроме|не(?!\s+(?:менее|меньше|ниже|более|больше|выше)(?!\p{L})))(?!\p{L})/iu.test(
      text
    )
  ) {
    return null;
  }
  const parts = amountParts(text);
  if (!parts.length || parts.length > 2) {
    return null;
  }
  const prefix = stripSalaryCurrencies(text.slice(0, parts[0].index), config);
  if (/[-−]\s*$/u.test(prefix)) {
    return null;
  }
  const values = amountValues(parts);
  if (values.some((value) => !Number.isFinite(value) || value < 0)) {
    return null;
  }
  if (values.length === 2) {
    const lastEnd = parts[1].index + parts[1][0].length;
    const qualifiers = `${prefix.replace(/(?:\bfrom|(?<!\p{L})от)\s*$/iu, '')} ${text.slice(lastEnd)}`;
    return values[0] <= values[1] &&
      rangeSeparator(text, parts, prefix, config) &&
      !boundary(qualifiers, values[0])
      ? { low: values[0], high: values[1] }
      : null;
  }
  return boundary(text, values[0]) ?? { low: values[0], high: values[0] };
};
const contains = (band, target) =>
  (band.lowOpen ? target > band.low : target >= band.low) &&
  (band.highOpen ? target < band.high : target <= band.high);
const compatibleRanges = (choices, selection, config) =>
  choices.flatMap((choice) => {
    if (
      typeof choice !== 'string' ||
      choice.length > 2000 ||
      unknownSalaryCurrency(choice, config)
    ) {
      return [];
    }
    const currencies = salaryCurrencies(choice, config);
    const basis = salaryBasis(choice);
    const period = salaryPeriod(choice);
    if (
      currencies.length > 1 ||
      (currencies.length === 1 && currencies[0].code !== selection.currency) ||
      (basis && basis !== selection.basis) ||
      (period && period !== selection.period)
    ) {
      return [];
    }
    const band = range(choice, config);
    return band ? [{ ...band, choice }] : [];
  });
export const salaryOption = (choices, targets, selection, config, closest) => {
  if (!Array.isArray(choices) || choices.length > 100) {
    return null;
  }
  if (
    choices.some(
      (choice) =>
        typeof choice === 'string' &&
        choice.length <= 2000 &&
        salaryAmounts(choice).length > 0 &&
        (unknownSalaryCurrency(choice, config) ||
          salaryCurrencies(choice, config).some(
            ({ code }) => code !== selection.currency
          ))
    )
  ) {
    return null;
  }
  const bands = compatibleRanges(choices, selection, config);
  // Each basis must be unambiguous before requiring the same choice for both.
  // Intersecting their matches alone can hide an overlap for just one target.
  if (
    targets.some(
      (target) => bands.filter((band) => contains(band, target)).length > 1
    )
  ) {
    return null;
  }
  const matches = bands.filter((band) =>
    targets.every((target) => contains(band, target))
  );
  if (matches.length) {
    return matches.length === 1
      ? { choice: matches[0].choice, contained: true }
      : null;
  }
  if (!closest || !bands.length) {
    return null;
  }
  // Each basis must independently choose the same unique nearest form band.
  const nearest = targets.map((target) => {
    const distance = (band) =>
      Math.max(band.low - target, target - band.high, 0);
    const minimum = Math.min(...bands.map(distance));
    const choices = bands.filter((band) => distance(band) === minimum);
    return choices.length === 1 ? choices[0].choice : null;
  });
  return nearest[0] && nearest.every((choice) => choice === nearest[0])
    ? { choice: nearest[0], contained: false }
    : null;
};
