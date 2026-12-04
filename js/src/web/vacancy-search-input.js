/** A pasted URL owns its filters; a separately selected résumé may replace it. */
export const vacancySearchInput = (
  {
    keepBrowserOpen: _keepBrowserOpen,
    browserIdleTimeout: _browserIdleTimeout,
    singleTab: _singleTab,
    ...values
  },
  page
) => ({
  ...(values.searchUrl
    ? {
        url: values.searchUrl,
        resume: values.resume || undefined,
        browserSlot: values.browserSlot,
        resumeLanguage: values.resumeLanguage,
        skipResponded: values.skipResponded,
        excludeText: values.excludeText,
      }
    : {
        ...values,
        salary: values.salary === '' ? undefined : Number(values.salary),
      }),
  page,
  headless: values.mode === 'inherit' ? undefined : values.mode === 'headless',
});

export const vacancyReadRetention = (values, supported) =>
  supported
    ? {
        keepBrowserOpen: values.keepBrowserOpen,
        ...(values.keepBrowserOpen && {
          browserIdleTimeout: Number(values.browserIdleTimeout),
          singleTab: values.singleTab,
        }),
      }
    : {};

export const foregroundVacancySearchInput = (values, page, retention) => ({
  ...vacancySearchInput(values, page),
  ...vacancyReadRetention(values, retention),
});

export const vacancyUrlFilterDisabled = (values, key) =>
  Boolean(values.searchUrl) &&
  ['query', 'area', 'salary', 'currency', 'order', 'remote'].includes(key);
