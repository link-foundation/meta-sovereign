import React from 'react';

const el = React.createElement;
const sections = [
  'mentioned',
  'requiredMissing',
  'preferredMissing',
  'otherMissing',
];

export const ApplicationResumeAliases = ({ result, t, children }) => {
  if (!result || result.state === 'no-changes') {
    return null;
  }
  const attributes = { 'data-application-resume-aliases': result.state };
  if (result.state === 'unavailable') {
    return el(
      'p',
      { className: 'meta', ...attributes },
      t('application.aliasesUnavailable')
    );
  }
  return el(
    'details',
    { open: true, style: { overflowWrap: 'anywhere' }, ...attributes },
    [
      el(
        'summary',
        { key: 'label' },
        t('application.aliasesTitle', { title: result.resume.title })
      ),
      el(
        'ul',
        { key: 'aliases' },
        result.aliases.map(({ canonical, spelling }) =>
          el(
            'li',
            { key: JSON.stringify([canonical, spelling]) },
            `${canonical} (${spelling})`
          )
        )
      ),
      children,
    ]
  );
};

export const ApplicationResumeComparison = ({ comparison, t }) => {
  if (!comparison) {
    return null;
  }
  if (comparison.state === 'unavailable') {
    return el(
      'p',
      {
        className: 'meta',
        'data-application-resume-comparison': comparison.state,
      },
      t('application.comparisonUnavailable')
    );
  }
  const classified = new Set([
    ...comparison.requiredMissing,
    ...comparison.preferredMissing,
  ]);
  const rows = {
    ...comparison,
    otherMissing: comparison.missing.filter((term) => !classified.has(term)),
  };
  return el(
    'details',
    {
      open: true,
      'data-application-resume-comparison': comparison.state,
      style: { overflowWrap: 'anywhere' },
    },
    el(
      'summary',
      null,
      t('application.comparisonTitle', { title: comparison.resume.title })
    ),
    el(
      'dl',
      null,
      sections.flatMap((key) => [
        el('dt', { key: `${key}-label` }, t(`application.comparison.${key}`)),
        el(
          'dd',
          { key, style: { marginInlineStart: 0 } },
          rows[key].join(', ') || t('application.comparisonNone')
        ),
      ])
    )
  );
};
