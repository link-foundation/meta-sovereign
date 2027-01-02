import React, { useMemo, useState } from 'react';
import { networkName } from './connection-guides.js';
import { Icon } from './icons.js';
import { dayGroup } from './chat-model.js';
import { chatBranches, treeEntries } from './chat-tree-model.js';

const el = React.createElement;

export const TreeToggle = ({ active, choose, t }) =>
  el(
    'button',
    {
      type: 'button',
      className: 'ghost icon-btn',
      'data-chat-tree': '',
      'aria-label': t('chat.tree'),
      'aria-pressed': active,
      title: t('chat.tree'),
      onClick: () => choose(!active),
    },
    el(
      'svg',
      {
        width: 18,
        height: 18,
        viewBox: '0 0 20 20',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.6,
        'aria-hidden': true,
      },
      el('path', { d: 'M3 2v14h7M3 7h7M10 5h7v4h-7zM10 14h7v4h-7z' })
    )
  );

const branchTitle = (t, { type, value }) => {
  if (type === 'provider') {
    return networkName(t, value);
  }
  return type === 'folder' ? value : t(`chat.${type}.${value}`);
};

export const TreeBranch = ({ entry, toggle, t }) => {
  const { expanded, count } = entry.branch;
  const title = branchTitle(t, entry.branch);
  return el(
    'button',
    {
      type: 'button',
      className: 'chat-tree-branch',
      'data-chat-branch': entry.branch.type,
      'aria-expanded': expanded,
      title,
      onClick: () => toggle(entry.key),
    },
    [
      el(Icon, {
        key: 'icon',
        name: expanded ? 'chevron-down' : 'chevron-right',
        size: 16,
      }),
      el('span', { key: 'name' }, title),
      el('small', { key: 'count' }, count),
    ]
  );
};

export const useTreeEntries = (active, chats, sort, tags) => {
  const [collapsed, setCollapsed] = useState(() => new Set());
  const toggle = (key) =>
    setCollapsed((previous) => {
      const next = new Set(previous);
      if (!next.delete(key)) {
        next.add(key);
      }
      return next;
    });
  const entries = useMemo(() => {
    if (!active) {
      return null;
    }
    const now = Date.now();
    const pathOf = (chat) =>
      chatBranches(
        chat,
        tags,
        sort === 'oldest' ? dayGroup(chat.last.at, now) : null
      );
    return treeEntries(chats, pathOf, collapsed);
  }, [active, chats, sort, tags, collapsed]);
  return { entries, toggle };
};
