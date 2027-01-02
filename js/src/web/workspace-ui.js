import React from 'react';
import { onTabListKeyDown } from './tab-keyboard.js';

const el = React.createElement;
const tabId = (id) => `workspace-tab-${id}`;
const panelId = (id) => `workspace-panel-${id}`;

// Share Link Foundation's roving focus and RTL behavior with Chat and
// Connections. The workspace owns selection and the lifetime of each tool.
export const WorkspaceTabs = ({
  tabs,
  value,
  onChange,
  label,
  className = 'workspace-tabs',
}) =>
  el(
    'div',
    {
      className,
      role: 'tablist',
      'aria-label': label,
      onKeyDown: onTabListKeyDown,
    },
    tabs.map(({ id, label: title }) =>
      el(
        'button',
        {
          key: id,
          id: tabId(id),
          type: 'button',
          role: 'tab',
          'aria-controls': panelId(id),
          'aria-selected': value === id,
          tabIndex: value === id ? 0 : -1,
          onClick: () => onChange(id),
        },
        title
      )
    )
  );

export const WorkspaceTabPanel = ({
  id,
  children,
  hidden,
  className = 'workspace-tab-panel',
}) =>
  el(
    'div',
    {
      id: panelId(id),
      className,
      role: 'tabpanel',
      'aria-labelledby': tabId(id),
      hidden,
      tabIndex: 0,
    },
    children
  );
