import React from 'react';
import { vacancyDiscoveryDefaults } from './discovery-state.js';
import { SalaryFields } from './question-salary-fields.js';
import { DiscoveryResumeChoice } from './discovery-resume-choice.js';
import {
  salaryLadderSettings,
  salaryTierFloor,
} from '../jobs/salary-ladder.js';

const el = React.createElement;
const button = (name, callback, disabled, t) =>
  el(
    'button',
    {
      key: name,
      type: 'button',
      'data-discovery-action': name,
      disabled,
      onClick: () => {
        void Promise.resolve()
          .then(callback)
          .catch(() => {});
      },
    },
    t(`discovery.${name}`)
  );

export const VacancyDiscoveryView = ({ state, t }) => {
  const discovery = state.discovery;
  const job = discovery?.receipt?.discovery;
  if (!discovery || (state.capabilities?.discovery !== true && !job)) {
    return null;
  }
  const { bounds = vacancyDiscoveryDefaults, setBounds } = discovery;
  const valid =
    validSalarySettings(bounds) &&
    [
      [bounds.maxPages, 100],
      [bounds.maxVacancies, 1000],
      [bounds.durationMs / 1000, 86400],
    ].every(
      ([value, max]) => Number.isInteger(value) && value >= 1 && value <= max
    );
  const frozen = discovery.busy || job?.phase === 'running';
  return el('section', { className: 'col', 'data-vacancy-discovery': true }, [
    el('h3', { key: 'title' }, t('discovery.title')),
    el('p', { key: 'hint', className: 'meta' }, t('discovery.hint')),
    el(DiscoveryBounds, {
      key: 'bounds',
      frozen,
      bounds,
      setBounds,
      t,
      api: state.application?.api,
      pastedSearch: Boolean(state.values?.searchUrl),
    }),
    el('div', { key: 'actions', className: 'row' }, [
      button(
        'start',
        () => discovery.start(bounds),
        discoveryStartDisabled(state, frozen, valid, bounds.latestResume),
        t
      ),
      button('status', discovery.refresh, discovery.busy, t),
      button(
        'stop',
        discovery.stop,
        discovery.busy || job?.phase !== 'running',
        t
      ),
    ]),
    discovery.error
      ? el(
          'p',
          { key: 'error', role: 'alert' },
          `${t('vacancy.failed')} (${discovery.error})`
        )
      : null,
    job ? el(DiscoveryReceipt, { key: 'receipt', job, t }) : null,
  ]);
};

const validSalarySettings = (input) => {
  try {
    salaryLadderSettings(input);
    return true;
  } catch {
    return false;
  }
};
const DiscoveryBounds = ({ frozen, bounds, setBounds, t, api, pastedSearch }) =>
  el(
    'fieldset',
    { key: 'bounds', disabled: frozen, className: 'automation-fieldset' },
    [
      el('legend', { key: 'legend' }, t('discovery.bounds')),
      el('label', { key: 'latestResume', className: 'row' }, [
        el('input', {
          key: 'input',
          type: 'checkbox',
          checked: bounds.latestResume,
          'data-discovery-field': 'latestResume',
          onChange: (event) =>
            setBounds({ ...bounds, latestResume: event.target.checked }),
        }),
        t('discovery.latestResume'),
      ]),
      bounds.latestResume && pastedSearch
        ? el(
            'p',
            { key: 'latestResumeConflict', className: 'meta' },
            t('discovery.latestResumeConflict')
          )
        : null,
      el('label', { key: 'collect', className: 'row' }, [
        el('input', {
          key: 'input',
          type: 'checkbox',
          checked: bounds.collectVacancies,
          'data-discovery-field': 'collectVacancies',
          onChange: (event) =>
            setBounds({ ...bounds, collectVacancies: event.target.checked }),
        }),
        t('application.collectVacancies'),
      ]),
      el(
        'p',
        { key: 'collectionHint', className: 'meta' },
        t('discovery.collectionHint')
      ),
      ...[
        ['maxPages', 100, bounds.maxPages],
        ['maxVacancies', 1000, bounds.maxVacancies],
        ['durationMs', 86400, bounds.durationMs / 1000],
      ].map(([name, max, value]) =>
        el('label', { key: name, className: 'col' }, [
          t(`discovery.${name}`),
          el('input', {
            key: 'input',
            type: 'number',
            min: 1,
            max,
            step: 1,
            value,
            'data-discovery-field': name,
            onChange: (event) =>
              setBounds({
                ...bounds,
                [name]:
                  Number(event.target.value) *
                  (name === 'durationMs' ? 1000 : 1),
              }),
          }),
        ])
      ),
      el('label', { key: 'refresh', className: 'row' }, [
        el('input', {
          key: 'input',
          type: 'checkbox',
          checked: bounds.refresh,
          'data-discovery-field': 'refresh',
          onChange: (event) =>
            setBounds({ ...bounds, refresh: event.target.checked }),
        }),
        t('discovery.refresh'),
      ]),
      el('label', { key: 'ladder', className: 'row' }, [
        el('input', {
          key: 'input',
          type: 'checkbox',
          checked: bounds.salaryLadder,
          'data-discovery-field': 'salaryLadder',
          onChange: (event) =>
            setBounds({ ...bounds, salaryLadder: event.target.checked }),
        }),
        t('discovery.salaryLadder'),
      ]),
      el(
        'p',
        { key: 'salaryHint', className: 'meta' },
        t('discovery.salaryHint')
      ),
      el(SalaryFields, {
        key: 'salary',
        api,
        salary: bounds.salaryConfig,
        set: (salaryConfig) => setBounds({ ...bounds, salaryConfig }),
      }),
    ]
  );

const DiscoveryReceipt = ({ job, t }) =>
  el(
    'div',
    {
      key: 'receipt',
      className: 'col',
      role: 'status',
      'data-discovery-phase': job.phase,
    },
    [
      el('p', { key: 'phase' }, t(`discovery.phase.${job.phase}`)),
      job.options.keepBrowserOpen
        ? el(
            'p',
            {
              key: 'browser',
              className: 'meta',
              'data-discovery-browser-retention': true,
            },
            t('discovery.browserRetention', {
              slot: job.options.browserSlot,
              minutes: job.options.browserIdleTimeout,
            })
          )
        : null,
      el(
        'p',
        {
          key: 'collection',
          'data-discovery-collection':
            job.options.collectVacancies === false ? 'memory' : 'enabled',
        },
        t(
          job.options.collectVacancies === false
            ? 'discovery.collectionMemory'
            : 'application.collectionEnabled'
        )
      ),
      el(
        'p',
        { key: 'progress' },
        t('discovery.progress', {
          pages: job.pages,
          count: job.entries.length,
          duplicates: job.duplicates,
        })
      ),
      job.reason
        ? el('p', { key: 'reason' }, t(`discovery.reason.${job.reason}`))
        : null,
      job.salaryTier === undefined
        ? null
        : el(
            'p',
            { key: 'tier' },
            t('discovery.salaryTier', {
              tier: job.salaryTier + 1,
              floor: salaryTierFloor(job.options, job.salaryTier),
            })
          ),
      job.code ? el('p', { key: 'code' }, job.code) : null,
      el(
        'p',
        {
          key: 'source',
          className: 'meta',
          style: { overflowWrap: 'anywhere' },
        },
        t('discovery.source', {
          query: job.options.search.query || '—',
          resume: job.options.search.resume || '—',
          pages: job.options.maxPages,
          maximum: job.options.maxVacancies,
        })
      ),
      el(DiscoveryResumeChoice, {
        key: 'resume-choice',
        choice: job.resumeChoice,
        t,
      }),
      ...job.entries.map((row) =>
        el(
          'article',
          {
            key: row.card.url,
            className: 'col',
            'data-discovery-card': row.card.url,
          },
          [
            el(
              'a',
              {
                key: 'title',
                href: row.card.url,
                target: '_blank',
                rel: 'noreferrer',
              },
              row.card.title
            ),
            el(
              'span',
              { key: 'reason' },
              t(`vacancySelection.${row.decision.reason}`)
            ),
            row.pay
              ? el('span', { key: 'pay' }, t(`discovery.pay.${row.pay.action}`))
              : null,
            row.capturedAt
              ? el(
                  'span',
                  { key: 'date', className: 'meta' },
                  t(
                    job.options.collectVacancies === false
                      ? 'discovery.readAt'
                      : 'vacancySelection.cachedAt',
                    { date: row.capturedAt }
                  )
                )
              : null,
          ]
        )
      ),
    ]
  );

const discoveryStartDisabled = (state, frozen, valid, latestResume) =>
  frozen ||
  !valid ||
  state.discoveryRetentionValid === false ||
  !state.discovery.known ||
  Boolean(state.busy) ||
  !(latestResume ? state.validLatestResumeSearch : state.valid) ||
  state.capabilities?.discovery !== true;
