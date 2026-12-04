import React from 'react';

export const DiscoveryResumeChoice = ({ choice, t }) =>
  choice
    ? React.createElement(
        'p',
        { className: 'meta', 'data-discovery-resume-reason': choice.reason },
        [
          t(`vacancy.resumeReason.${choice.reason}`),
          choice.languageEvidence === 'unknown'
            ? null
            : t(`discovery.resumeEvidence.${choice.languageEvidence}`),
        ]
          .filter(Boolean)
          .join(' · ')
      )
    : null;
