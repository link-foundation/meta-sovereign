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

// Match each complete phrase before considering a shorter marker inside it.
const boundaryPattern = new RegExp(
  [
    /(?:>=|≥)|(?<!\p{L})(?:from|at\s+least|no\s+(?:less|lower)\s+than|от|не\s+(?:менее|меньше|ниже)|(?:or|and)\s+(?:more|above)|(?:и|или)\s+(?:более|выше))(?!\p{L})/u,
    /(?:<=|≤)|(?<!\p{L})(?:up\s+to|at\s+most|no\s+(?:more|higher)\s+than|to|до|не\s+(?:более|больше|выше)|(?:or|and)\s+(?:less|below)|(?:и|или)\s+(?:менее|ниже))(?!\p{L})/u,
    />|(?<!\p{L})(?:over|above|more\s+than|свыше|более|больше|выше)(?!\p{L})/u,
    /<|(?<!\p{L})(?:under|below|less\s+than|менее|меньше|ниже)(?!\p{L})/u,
  ]
    .map((pattern) => `(${pattern.source})`)
    .join('|'),
  'giu'
);
const boundaryMarkers = (label) => {
  // Russian gross qualifiers use the same word as an inclusive ceiling.
  const text = label.replace(
    /(?<!\p{L})до\s+(?:вычета|уплаты|налог\p{L}*|ндфл)(?!\p{L})/giu,
    ''
  );
  return Array.from(
    text.matchAll(boundaryPattern),
    ([marker, atLeast, atMost, over]) => ({
      marker,
      lower: Boolean(atLeast || over),
      open: !(atLeast || atMost),
    })
  );
};
const fullBoundaryMarker = (text) => {
  const [marker] = boundaryMarkers(text);
  return marker?.marker === text ? marker : undefined;
};
const singleRange = (text, value) => {
  const [marker, ...others] = boundaryMarkers(text);
  if (!marker) {
    return { low: value, high: value };
  }
  if (
    others.some(
      ({ lower, open }) => lower !== marker.lower || open !== marker.open
    )
  ) {
    return null;
  }
  return marker.lower
    ? { low: value, high: Infinity, lowOpen: marker.open }
    : { low: 0, high: value, highOpen: marker.open };
};
const pairedRange = (prefix, separator, suffix, values) => {
  const second = /^(?:and|и)\s+(.+)$/iu.exec(separator);
  if (!second || suffix) {
    return null;
  }
  const firstMarker = fullBoundaryMarker(prefix);
  const secondMarker = fullBoundaryMarker(second[1]);
  if (
    !firstMarker ||
    !secondMarker ||
    firstMarker.lower === secondMarker.lower
  ) {
    return null;
  }
  const [low, high] = firstMarker.lower ? values : values.toReversed();
  const [lowOpen, highOpen] = firstMarker.lower
    ? [firstMarker.open, secondMarker.open]
    : [secondMarker.open, firstMarker.open];
  return low < high || (low === high && !lowOpen && !highOpen)
    ? { low, high, lowOpen, highOpen }
    : null;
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
  const prefix = stripSalaryCurrencies(
    text.slice(0, parts[0].index),
    config
  ).trim();
  if (/[-−]\s*$/u.test(prefix)) {
    return null;
  }
  const values = amountValues(parts);
  if (values.some((value) => !Number.isFinite(value) || value < 0)) {
    return null;
  }
  if (values.length === 2) {
    const firstEnd = parts[0].index + parts[0][0].length;
    const lastEnd = parts[1].index + parts[1][0].length;
    const separator = stripSalaryCurrencies(
      text.slice(firstEnd, parts[1].index),
      config
    ).trim();
    const suffix = stripSalaryCurrencies(text.slice(lastEnd), config).trim();
    const pair = pairedRange(prefix, separator, suffix, values);
    if (pair) {
      return pair;
    }
    const connector = separator.replaceAll('.', ' ').trim();
    const interval =
      /^(?:[-–—−]|до|to)$/iu.test(connector) ||
      (/^(?:and|и)$/iu.test(connector) &&
        /(?:\bbetween|между)\s*$/iu.test(prefix));
    const qualifiers = `${prefix.replace(/(?:\bfrom|(?<!\p{L})от)\s*$/iu, '')} ${text.slice(lastEnd)}`;
    return values[0] <= values[1] &&
      interval &&
      !boundaryMarkers(qualifiers).length
      ? { low: values[0], high: values[1] }
      : null;
  }
  return singleRange(text, values[0]);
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
