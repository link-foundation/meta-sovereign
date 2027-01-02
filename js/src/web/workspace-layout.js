import React, { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { WorkspaceTabs, WorkspaceTabPanel } from './workspace-ui.js';
import { useLayoutBlocks } from './workspace-layout-hooks.js';
import {
  layoutGroups,
  moveBlock,
  normalizeLayout,
  readLayout,
  setLayout,
  subscribeLayout,
} from './workspace-layout-model.js';

const el = React.createElement;

export const startWorkspaceLayout = () => {
  const root = globalThis.document.documentElement;
  const update = () => {
    const { chat } = readLayout();
    root.toggleAttribute('data-directory-right', chat.order[0] !== 'side');
    root.toggleAttribute('data-directory-hidden', chat.hidden.includes('side'));
  };
  update();
  const stop = subscribeLayout(update);
  return () => {
    stop();
    root.removeAttribute('data-directory-right');
    root.removeAttribute('data-directory-hidden');
  };
};

const tabs = [
  {
    id: 'layout-columns',
    label: 'Panels',
    groups: ['shell', 'chat', 'operator'],
  },
  { id: 'layout-navigation', label: 'Navigation', groups: ['navigation'] },
  {
    id: 'layout-controls',
    label: 'Controls',
    groups: ['header', 'directory', 'actions'],
  },
  { id: 'layout-settings', label: 'Settings', groups: ['settings'] },
];

const button = (label, onClick, props = {}) =>
  el('button', { key: label, type: 'button', onClick, ...props }, label);

const hints = {
  shell: 'Columns apply to wide screens. Phones keep bottom navigation.',
  chat: 'On wide screens the directory can be hidden while a chat is open.',
  navigation:
    'After customization, the first four visible views appear on the phone bar.',
  directory: 'Some controls only appear when their feature is available.',
};

const BlockList = ({ id, group, change }) => {
  const { label, blocks, required } = layoutGroups[id];
  const drag = useRef(null);
  const move = (name, target) => {
    const next = moveBlock(group, name, target);
    if (group !== next) {
      change(next, `${blocks[name]} moved to position ${target + 1}.`);
    }
  };
  const row = (name, index) => {
    const title = blocks[name];
    const hidden = group.hidden.includes(name);
    const toggle = () => {
      const next = hidden
        ? group.hidden.filter((value) => value !== name)
        : [...group.hidden, name];
      change(
        { ...group, hidden: next },
        `${title} ${hidden ? 'added' : 'removed'}.`
      );
    };
    const arrow = (direction, delta) => {
      const target = index + delta;
      return button(delta < 0 ? '↑' : '↓', () => move(name, target), {
        'aria-label': `Move ${title} ${direction}`,
        'aria-disabled': target < 0 || target >= group.order.length,
      });
    };
    return el(
      'li',
      {
        key: name,
        draggable: true,
        'data-layout-block': name,
        onDragStart(event) {
          drag.current = name;
          event.dataTransfer.setData('text/plain', name);
          event.dataTransfer.effectAllowed = 'move';
        },
        onDragEnd() {
          drag.current = null;
        },
        onDragOver(event) {
          if (drag.current) {
            event.preventDefault();
          }
        },
        onDrop(event) {
          if (drag.current) {
            event.preventDefault();
            move(drag.current, index);
            drag.current = null;
          }
        },
        onKeyDown(event) {
          if (event.altKey && ['ArrowUp', 'ArrowDown'].includes(event.key)) {
            event.preventDefault();
            move(name, index + (event.key === 'ArrowUp' ? -1 : 1));
          }
        },
      },
      [
        el('span', { key: 'handle', 'aria-hidden': true }, '⠿'),
        el('span', { key: 'title', className: hidden ? 'removed' : '' }, title),
        arrow('up', -1),
        arrow('down', 1),
        required.includes(name)
          ? el('small', { key: 'required' }, 'Required')
          : button(hidden ? 'Add' : 'Remove', toggle, {
              key: 'toggle',
              'aria-label': `${hidden ? 'Add' : 'Remove'} ${title}`,
            }),
      ]
    );
  };
  return el('section', { 'aria-label': label }, [
    el('div', { key: 'head', className: 'layout-list-head' }, [
      el('strong', { key: 'title' }, label),
      button('Reset', () => change(normalizeLayout()[id], `${label} reset.`), {
        'aria-label': `Reset ${label}`,
      }),
    ]),
    hints[id] && el('p', { key: 'hint' }, hints[id]),
    el('ol', { key: 'list' }, group.order.map(row)),
  ]);
};

const LayoutEditor = () => {
  const layout = useLayoutBlocks();
  const [tab, select] = useState(tabs[0].id);
  const [notice, announce] = useState('');
  const save = (next, message) => {
    const saved = setLayout(next);
    announce(saved ? message : `${message} Storage unavailable. Session only.`);
  };
  return el('div', { className: 'workspace-layout' }, [
    el(
      'p',
      { key: 'help' },
      'Drag a block, use the arrows or press Alt + ↑ / ↓. Changes apply immediately.'
    ),
    el(WorkspaceTabs, {
      key: 'tabs',
      tabs,
      value: tab,
      onChange: select,
      label: 'Layout groups',
    }),
    el('div', { key: 'status', className: 'layout-list-head' }, [
      el('span', { key: 'notice', role: 'status' }, notice),
      button('Reset all blocks', () => save({}, 'All blocks reset.')),
    ]),
    ...tabs.map(({ id, groups }) =>
      el(
        WorkspaceTabPanel,
        { key: id, id, hidden: tab !== id },
        tab === id &&
          groups.map((name) =>
            el(BlockList, {
              key: name,
              id: name,
              group: layout[name],
              change: (next, message) =>
                save({ ...layout, [name]: next }, message),
            })
          )
      )
    ),
  ]);
};

export const mountLayoutEditor = (container) => {
  const root = createRoot(container);
  root.render(el(LayoutEditor));
  return () => globalThis.queueMicrotask(() => root.unmount());
};
