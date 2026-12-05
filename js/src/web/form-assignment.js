import React, { useEffect, useState } from 'react';
import { useT } from './i18n.js';
import { FormAssignmentPublisher } from './form-assignment-publisher.js';
import { assignmentIssueConfirmed } from '../forms/assignment-repository.js';
import { refreshFormAttention } from './form-attention.js';
const el = React.createElement;

const assignmentLink = (key, url, label) =>
  el(
    'a',
    {
      key,
      href: url,
      target: '_blank',
      rel: 'noreferrer',
      style: { overflowWrap: 'anywhere' },
    },
    label
  );

export const FormAssignmentStatus = ({ assignment }) => {
  const t = useT();
  const repository = assignment?.repository;
  const issue = assignment?.issue;
  const showIssue =
    repository && assignmentIssueConfirmed(issue, repository.fullName);
  return assignment
    ? el(
        'div',
        {
          className: 'col',
          role: 'status',
          'data-form-assignment-state': assignment.state,
        },
        [
          el(
            'p',
            { key: 'status' },
            t(
              showIssue
                ? 'forms.assignment.handoff'
                : `forms.assignment.${assignment.state}`
            )
          ),
          repository
            ? assignmentLink('repo', repository.url, repository.url)
            : null,
          showIssue
            ? assignmentLink(
                'issue',
                issue.url,
                t('forms.assignment.issue', { number: issue.number })
              )
            : null,
        ]
      )
    : null;
};
export const FormAssignmentControl = ({
  api,
  inspection,
  assignment,
  busy,
  setBusy,
  onLinked,
  publishing,
  sourceInspectionAvailable,
}) => {
  const t = useT();
  const [repository, setRepository] = useState(
    assignment.repository?.url ?? ''
  );
  const [error, setError] = useState(null);
  const [checking, setChecking] = useState(false);
  useEffect(() => {
    setRepository(assignment.repository?.url ?? '');
    setError(null);
  }, [assignment.revision]);
  const linked = (value) => {
    onLinked(value);
    refreshFormAttention();
  };
  const submit = async (event) => {
    event.preventDefault();
    if (busy) {
      return;
    }
    setBusy(true);
    setChecking(true);
    setError(null);
    try {
      const result = await api.registerFormAssignment({
        inspection,
        repository,
        revision: assignment.revision,
      });
      linked(result.assignment);
    } catch (failure) {
      setError(failure.code ?? 'form-assignment-unconfirmed');
    } finally {
      setBusy(false);
      setChecking(false);
    }
  };
  return el('section', { className: 'card col', 'data-form-assignment': '' }, [
    el('h2', { key: 'title' }, t('forms.assignment.title')),
    el(FormAssignmentStatus, { key: 'status', assignment }),
    el('p', { key: 'hint', className: 'meta' }, t('forms.assignment.hint')),
    assignment.issue
      ? null
      : el(
          'p',
          { key: 'scope', className: 'meta' },
          t('forms.assignment.scope')
        ),
    publishing && api.draftFormAssignment && api.publishFormAssignment
      ? el(FormAssignmentPublisher, {
          key: 'publisher',
          api,
          sourceInspectionAvailable,
          inspection,
          assignment,
          busy,
          setBusy,
          onLinked: linked,
        })
      : null,
    api.registerFormAssignment
      ? el('form', { key: 'form', className: 'col', onSubmit: submit }, [
          el('label', { key: 'url', className: 'col' }, [
            t('forms.assignment.repository'),
            el('input', {
              key: 'input',
              type: 'url',
              required: true,
              value: repository,
              disabled: busy,
              'data-form-assignment-url': '',
              onChange: (event) => {
                setRepository(event.target.value);
                setError(null);
              },
            }),
          ]),
          el(
            'button',
            {
              key: 'submit',
              type: 'submit',
              disabled: busy,
              'aria-busy': checking,
              'data-action': 'link-assignment-repository',
            },
            t(checking ? 'forms.assignment.checking' : 'forms.assignment.link')
          ),
        ])
      : null,
    error
      ? el(
          'p',
          { key: 'error', role: 'alert', 'data-form-assignment-error': error },
          t('forms.assignment.error', { code: error })
        )
      : null,
  ]);
};
