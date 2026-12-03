const names = [
  'collectVacancies',
  'compareResume',
  'vacancyInsights',
  'updateResumeAliases',
];

/** Leave unspecified settings absent so older saved review signatures still match. */
export const applicationInsightSettings = (input) =>
  input.vacancyInsights === false
    ? {
        collectVacancies: false,
        compareResume: false,
        vacancyInsights: false,
        ...(input.updateResumeAliases === undefined
          ? {}
          : { updateResumeAliases: false }),
      }
    : Object.fromEntries(
        names
          .filter((name) => input[name] !== undefined)
          .map((name) => [name, input[name]])
      );

export const matchingApplicationInsights = (actual, input = {}) => {
  const expected = applicationInsightSettings(input);
  return (
    Boolean(actual) &&
    (actual.vacancyInsights !== false ||
      (actual.collectVacancies === false &&
        actual.compareResume === false &&
        actual.updateResumeAliases !== true)) &&
    names.every(
      (name) =>
        (actual[name] === undefined || typeof actual[name] === 'boolean') &&
        (input[name] === undefined || typeof input[name] === 'boolean') &&
        (expected[name] === undefined || actual[name] === expected[name])
    )
  );
};
