import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { chatHash } from './app-route.js';
import { useT } from './i18n.js';
import { openWorkspaceAgents } from './workspace-agents.js';
import {
  discussionContext,
  discussionTargets,
  discussionText,
} from './discussion-model.js';

const el = React.createElement;

const option = (value, label) => el('option', { key: value, value }, label);

const toggle = (label, checked, set) =>
  el(
    'label',
    { key: label },
    el('input', {
      type: 'checkbox',
      checked,
      onChange: (event) => set(event.target.checked),
    }),
    ' ',
    label
  );

const useDiscussionContext = (state, excerpt) => {
  // Freeze the preview even if another message arrives while composing.
  const [context] = useState(() =>
    discussionContext(state.current, state.messages)
  );
  const [source] = useState(state.current.key);
  const [messageId] = useState(state.messages.at(-1)?.id);

  const available =
    source === state.current.key &&
    (!excerpt ||
      state.messages.some(
        (message) =>
          message.id === messageId &&
          discussionContext(state.current, [message]).excerpt ===
            context.excerpt
      ));
  return { available, context };
};

export const Discussion = ({ state, close }) => {
  const t = useT();
  const title = t('chat.discuss.open');
  const dialog = useRef(null);
  const [query, search] = useState('');
  const [target, choose] = useState('');
  const [question, write] = useState('');
  const [reference, include] = useState(false);
  const [excerpt, quote] = useState(false);
  const [queued, setQueued] = useState(null);
  const { available, context } = useDiscussionContext(state, excerpt);
  const [quoted, edit] = useState(context.excerpt);
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  const people = useMemo(
    () => discussionTargets(state.all, state.current),
    [state.all, state.current]
  );
  const options = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return people
      .filter((chat) =>
        [chat.name, chat.source, chat.chat].some((value) =>
          String(value).toLowerCase().includes(needle)
        )
      )
      .slice(0, 50);
  }, [people, query]);
  const recipient = people.find((chat) => chat.key === target);
  const agent = target === 'agent';
  const draft = discussionText(
    question,
    reference && context.reference,
    excerpt && quoted
  );
  const ready = available && question.trim() && (agent || recipient);
  const submit = () => {
    if (!ready || queued) {
      return;
    }
    if (agent) {
      close();
      openWorkspaceAgents({ draft });
    } else {
      state.composer.discuss(recipient, draft);
      setQueued(recipient);
    }
  };
  return createPortal(
    el(
      'dialog',
      {
        ref: dialog,
        className: 'delete-dialog export-dialog',
        'data-discussion': '',
        'aria-label': title,
        onCancel: close,
      },
      el('h3', null, title),
      queued
        ? el(
            'p',
            { role: 'status' },
            t('chat.discuss.queued'),
            ' ',
            el('a', { href: chatHash(queued), onClick: close }, queued.name)
          )
        : el(
            'div',
            { className: 'export-form' },
            el('strong', null, state.current.name),
            (people.length > 50 || query) &&
              el('input', {
                type: 'search',
                'aria-label': t('chat.share.search'),
                placeholder: t('chat.share.search'),
                value: query,
                onChange: (event) => {
                  search(event.target.value);
                  choose('');
                },
              }),
            el(
              'select',
              {
                'aria-label': t('chat.discuss.to'),
                value: target,
                onChange: (event) => choose(event.target.value),
              },
              option('', t('chat.discuss.to')),
              option('agent', t('chat.discuss.agent')),
              el(
                'optgroup',
                { label: t('chat.discuss.people') },
                (recipient && !options.includes(recipient)
                  ? [recipient, ...options]
                  : options
                ).map((chat) =>
                  option(
                    chat.key,
                    `${chat.name} · ${chat.source} · ${chat.chat}`
                  )
                )
              )
            ),
            el('textarea', {
              rows: 3,
              'aria-label': t('chat.discuss.question'),
              placeholder: t('chat.discuss.question'),
              value: question,
              onChange: (event) => write(event.target.value),
            }),
            toggle(t('chat.discuss.reference'), reference, include),
            context.excerpt && toggle(t('chat.discuss.quote'), excerpt, quote),
            excerpt &&
              el('textarea', {
                'aria-label': t('chat.discuss.quote'),
                rows: 3,
                maxLength: 500,
                value: quoted,
                onChange: (event) => edit(event.target.value),
              }),
            el('small', null, t('chat.discuss.preview')),
            el('output', null, draft)
          ),
      el(
        'div',
        { className: 'delete-dialog-btns' },
        el('button', { type: 'button', onClick: close }, t('chat.about.close')),
        !queued &&
          el(
            'button',
            { type: 'button', disabled: !ready, onClick: submit },
            t(agent ? 'chat.discuss.continue' : 'chat.discuss.send')
          )
      )
    ),
    globalThis.document.body
  );
};
