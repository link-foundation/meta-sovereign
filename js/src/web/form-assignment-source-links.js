import React from 'react';
import { useT } from './i18n.js';
import { MAX_ADDITIONAL_ASSIGNMENT_SOURCES } from '../assignments/source-links.js';

const el = React.createElement;
const readableUrl = (value) => {
  try {
    const url = new URL(value);
    return (
      ['http:', 'https:'].includes(url.protocol) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
};

const SourceLinkList = ({ documents, selection, inspect, disabled }) => {
  const t = useT();
  const opened = new Set(
    documents.flatMap(({ evidence }) => [evidence.url, evidence.requestedUrl])
  );
  const choices = documents.flatMap(({ evidence, links }) =>
    links
      .filter(({ url }) => !opened.has(url))
      .map((link) => ({ ...link, from: evidence.url }))
  );
  if (!choices.length) {
    return el(
      'p',
      { className: 'meta', role: 'status' },
      t('assignment.instructions-no-more-links')
    );
  }
  return el(
    'ul',
    { className: 'col', 'data-assignment-instruction-links': '' },
    choices.map(({ from, url, label }) =>
      el('li', { key: `${from} ${url}`, className: 'col' }, [
        el(
          'button',
          {
            key: 'read',
            type: 'button',
            disabled:
              disabled ||
              selection.length === MAX_ADDITIONAL_ASSIGNMENT_SOURCES,
            'data-assignment-instruction-link': url,
            onClick: () => inspect([...selection, { from, url }]),
          },
          t('assignment.instructions-include-link', { label })
        ),
        el(
          'small',
          {
            key: 'url',
            className: 'meta',
            style: { overflowWrap: 'anywhere' },
          },
          url
        ),
      ])
    )
  );
};

export const AssignmentSourceLinks = ({
  url,
  disabled,
  working,
  documents,
  selection,
  inspect,
  clear,
}) => {
  const t = useT();
  if (!readableUrl(url)) {
    return null;
  }
  return el('div', { className: 'col', 'data-assignment-source-links': '' }, [
    el(
      'button',
      {
        key: 'inspect',
        type: 'button',
        disabled,
        'data-action': 'inspect-assignment-source',
        onClick: () => inspect(selection),
      },
      t(
        working
          ? 'assignment.instructions-inspecting'
          : 'assignment.instructions-inspect'
      )
    ),
    selection.length > 0
      ? el(
          'button',
          {
            key: 'clear',
            type: 'button',
            disabled,
            onClick: clear,
          },
          t('assignment.instructions-clear-links', { count: selection.length })
        )
      : null,
    documents?.length > 1
      ? el(
          'ul',
          {
            key: 'selected',
            className: 'col',
            'data-assignment-selected-instructions': '',
          },
          documents.slice(1).map(({ evidence }) =>
            el(
              'li',
              {
                key: evidence.requestedUrl,
                className: 'meta',
                style: { overflowWrap: 'anywhere' },
              },
              t('assignment.instructions-used', {
                title: evidence.title || evidence.url,
              })
            )
          )
        )
      : null,
    documents
      ? el(SourceLinkList, {
          key: 'links',
          documents,
          selection,
          inspect,
          disabled,
        })
      : null,
  ]);
};
