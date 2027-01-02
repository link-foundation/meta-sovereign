import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getLocalStorage } from '../storage/local-storage.js';
import { useLocaleContext } from './i18n.js';
import { Icon } from './icons.js';
import { useAppearance } from './appearance.js';
import { AppearanceSettings } from './settings-view.js';
import { WorkspaceTabs, WorkspaceTabPanel } from './workspace-ui.js';
import { mountWorkspaceInspector } from './workspace-inspector.js';
import { startWorkspaceLayout, mountLayoutEditor } from './workspace-layout.js';
import { WorkspaceInstructions } from './workspace-instructions.js';
import { WorkspaceTool } from './workspace-tools.js';
import { openWorkspaceAgents } from './workspace-agents.js';

const el = React.createElement;
const labels = {
  en: [
    'Workspace',
    'Appearance',
    'Inspect',
    'Layout',
    'Editor',
    'Terminal',
    'Switch side',
    'Panel width',
  ],
  ru: [
    'Рабочая область',
    'Оформление',
    'Элемент',
    'Макет',
    'Редактор',
    'Терминал',
    'Сменить сторону',
    'Ширина панели',
  ],
  zh: [
    '工作区',
    '外观',
    '检查',
    '布局',
    '编辑器',
    '终端',
    '切换侧边',
    '面板宽度',
  ],
  hi: [
    'कार्यक्षेत्र',
    'दिखावट',
    'निरीक्षण',
    'लेआउट',
    'संपादक',
    'टर्मिनल',
    'किनारा बदलें',
    'पैनल की चौड़ाई',
  ],
};
const ids = ['appearance', 'inspect', 'layout', 'monaco', 'terminal'];
const preference = 'metaSovereign.workspace.panel';
const initialSize = () => {
  try {
    const { side, width } = JSON.parse(
      getLocalStorage()?.getItem(preference) ?? '{}'
    );
    return {
      side: side === 'left' ? 'left' : 'right',
      width: Number.isInteger(width) && width >= 25 && width <= 95 ? width : 42,
    };
  } catch {
    return { side: 'right', width: 42 };
  }
};

const Layout = () => {
  const ref = useRef(null);
  useEffect(() => mountLayoutEditor(ref.current), []);
  return el('div', { ref });
};

const Appearance = () =>
  el(AppearanceSettings, {
    appearance: useAppearance(),
    id: 'editor-appearance',
  });

const useShortcut = (toggle) => {
  useEffect(() => {
    const shortcut = (event) => {
      if (event.ctrlKey && event.shiftKey && event.code === 'Comma') {
        event.preventDefault();
        toggle();
      }
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [toggle]);
};

const usePanelSize = () => {
  const [size, resize] = useState(initialSize);
  const save = (next) => {
    resize(next);
    try {
      getLocalStorage()?.setItem(preference, JSON.stringify(next));
    } catch {
      // Sizing still works for this session.
    }
  };
  return [size, save];
};

export const Workspace = () => {
  const { locale, t } = useLocaleContext();
  const words = labels[locale] ?? labels.en;
  const launcher = useRef(null);
  const panel = useRef(null);
  const host = useRef(null);
  const [inspector, setInspector] = useState(null);
  const [open, show] = useState(false);
  const [tab, select] = useState('appearance');
  const [tools, setTools] = useState([]);
  const [size, save] = usePanelSize();
  useEffect(startWorkspaceLayout, []);
  useEffect(() => {
    const controller = mountWorkspaceInspector(host.current);
    setInspector(controller);
    return controller.destroy;
  }, []);
  useEffect(() => {
    if (!open || tab !== 'inspect') {
      inspector?.cancel();
    }
  }, [open, tab, inspector]);
  useEffect(() => {
    if (open) {
      panel.current
        .querySelector('[role="tab"][aria-selected="true"]')
        ?.focus();
    }
  }, [open]);
  const toggle = () => {
    if (open) {
      launcher.current.focus();
    }
    show(!open);
  };
  useShortcut(toggle);
  const change = (id) => {
    select(id);
    if (['monaco', 'terminal'].includes(id) && !tools.includes(id)) {
      setTools([...tools, id]);
    }
  };
  const tabs = ids.map((id, index) => ({ id, label: words[index + 1] }));
  const content = {
    appearance: open && tab === 'appearance' && el(Appearance),
    inspect: el('div', { ref: host }),
    layout: open && tab === 'layout' && el(Layout),
  };
  const close = t('agents.close');
  const drawer = el(
    'aside',
    {
      id: 'workspace-panel',
      ref: panel,
      hidden: !open,
      'data-workspace-editor': '',
      'aria-label': words[0],
      'data-side': size.side,
      style: { '--workspace-width': `${size.width}vw` },
      onKeyDown: (event) => {
        if (
          event.key === 'Escape' &&
          !event.defaultPrevented &&
          !event.target.closest('.monaco-editor')
        ) {
          event.stopPropagation();
          toggle();
        }
      },
    },
    el(
      'div',
      { className: 'workspace-heading' },
      el('strong', null, words[0]),
      el(
        'button',
        { type: 'button', onClick: () => openWorkspaceAgents() },
        t('agents.title')
      ),
      el(
        'button',
        {
          type: 'button',
          title: words[6],
          'aria-label': words[6],
          onClick: () =>
            save({ ...size, side: size.side === 'left' ? 'right' : 'left' }),
        },
        '⇄'
      ),
      el(
        'button',
        { type: 'button', title: close, 'aria-label': close, onClick: toggle },
        el(Icon, { name: 'close' })
      )
    ),
    el(WorkspaceTabs, { tabs, value: tab, onChange: change, label: words[0] }),
    ...ids.map((id) =>
      el(
        WorkspaceTabPanel,
        { key: id, id, hidden: tab !== id },
        tools.includes(id) ? el(WorkspaceTool, { name: id }) : content[id]
      )
    ),
    el(
      'div',
      { className: 'workspace-footer' },
      el(WorkspaceInstructions, { inspector }),
      el(
        'label',
        null,
        words[7],
        el('input', {
          type: 'range',
          min: 25,
          max: 95,
          value: size.width,
          onChange: (event) =>
            save({ ...size, width: Number(event.target.value) }),
        })
      )
    )
  );
  return el(
    React.Fragment,
    null,
    el(
      'button',
      {
        ref: launcher,
        type: 'button',
        className: 'header-btn',
        'data-action': 'workspace',
        'data-workspace-editor': '',
        'aria-label': words[0],
        'aria-controls': 'workspace-panel',
        'aria-expanded': open,
        title: `${words[0]} (Ctrl+Shift+,)`,
        onClick: toggle,
      },
      el(Icon, { name: 'edit', size: 18 }),
      el('span', { className: 'btn-label' }, words[0])
    ),
    createPortal(drawer, document.body)
  );
};
