const invalid = () => {
  throw Object.assign(new Error('X message link metadata is unverified.'), {
    code: 'question-links-invalid',
  });
};

const httpTarget = (value) => {
  if (
    typeof value !== 'string' ||
    value.length > 2000 ||
    !/^https?:\/\/[^/?#@\s\\]+(?:[/?#][^\s\\]*)?$/iu.test(value) ||
    [...value].some((character) => character < ' ' || character === '\x7F')
  ) {
    invalid();
  }
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    invalid();
  }
  if (parsed.username || parsed.password) {
    invalid();
  }
  return value;
};

const fields = (rows, destinationFields) => {
  if (rows === undefined || rows === null) {
    return [];
  }
  if (!Array.isArray(rows) || rows.length > 20) {
    invalid();
  }
  return rows.map((row) => {
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      invalid();
    }
    const short =
      row.url === null || row.url === undefined
        ? undefined
        : httpTarget(row.url);
    const destinations = destinationFields
      .map((field) => row[field])
      .filter((value) => value !== null && value !== undefined)
      .map(httpTarget);
    if (!destinations.length && !short) {
      invalid();
    }
    return {
      short,
      destinations: destinations.length ? destinations : [short],
    };
  });
};

const urlsFrom = (entities) => {
  if (
    entities !== null &&
    entities !== undefined &&
    (typeof entities !== 'object' || Array.isArray(entities))
  ) {
    invalid();
  }
  return entities?.urls;
};

const apiDestinationFields = ['expanded_url', 'unwound_url'];

/** X API entities put destinations beside the text, including legacy DM payloads. */
export const xMessageTargets = (raw) => {
  const current = urlsFrom(raw?.entities);
  const legacy = urlsFrom(raw?.message_create?.message_data?.entities);
  if (current === undefined && legacy === undefined) {
    return undefined;
  }
  return uniqueTargets([
    ...fields(current, apiDestinationFields),
    ...fields(legacy, apiDestinationFields),
  ]);
};

const uniqueTargets = (rows) => [
  ...new Set(rows.flatMap(({ destinations }) => destinations)),
];

/** Retain exact archive destinations and keep the existing readable text. */
export const xArchiveTextLinks = (value, urls) => {
  const original = value ?? '';
  try {
    const rows = fields(urls, ['expanded']);
    let body = original;
    for (const {
      short,
      destinations: [expanded],
    } of rows) {
      if (short && short !== expanded && body.length <= 30000) {
        const parts = body.split(short);
        const length =
          body.length + (parts.length - 1) * (expanded.length - short.length);
        if (length <= 30000) {
          body = parts.join(expanded);
        }
      }
    }
    return { body, links: uniqueTargets(rows) };
  } catch (error) {
    if (error.code !== 'question-links-invalid') {
      throw error;
    }
    return { body: original, links: null };
  }
};
