import React, { useState } from 'react';
import {
  appearanceSnapshot,
  setSkin,
  setThemeMode,
  setAppearanceOverrides,
} from './appearance.js';
import { askWorkspaceAgent, workspaceAgentTools } from './workspace-agents.js';
import { readLayout, setLayout } from './workspace-layout-model.js';
import {
  instructionHelp,
  instructionPrompt,
  proposeInstructions,
} from './workspace-instructions-model.js';

const el = React.createElement;
const wrap = { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' };

const applyProposal = (proposal, inspector) => {
  const { selector, styles, skin, theme, overrides, layout } = proposal;
  if (
    proposal.appearance !== appearanceSnapshot() ||
    (selector && proposal.selected !== inspector?.selectedStyles())
  ) {
    throw new Error('Settings changed. Preview again.');
  }
  if (layout && JSON.stringify(readLayout()) !== proposal.originalLayout) {
    throw new Error('The layout changed. Preview again.');
  }
  if (
    selector &&
    (selector !== inspector?.selection() || !inspector.apply(selector, styles))
  ) {
    throw new Error('Check the selected element and preview again.');
  }
  if (skin) {
    setSkin(skin);
  }
  if (theme) {
    setThemeMode(theme);
  }
  if (Object.keys(overrides).length) {
    setAppearanceOverrides(overrides);
  }
  return !layout || setLayout(layout);
};

export const WorkspaceInstructions = ({ inspector, onChange }) => {
  const [draft, setDraft] = useState('');
  const [tools, setTools] = useState([]);
  const [tool, setTool] = useState('');
  const [proposal, setProposal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const context = {
    selector: inspector?.selection(),
  };
  const clear = () => {
    setProposal(null);
    setStatus('');
  };
  const loadAgents = async () => {
    setBusy(true);
    setStatus('Checking available agents…');
    try {
      const available = await workspaceAgentTools();
      setTools(available);
      setStatus(
        available.length ? '' : 'No agents enabled. Use local commands.'
      );
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusy(false);
    }
  };
  const preview = async () => {
    clear();
    setBusy(true);
    try {
      const appearance = appearanceSnapshot();
      const selected = inspector?.selectedStyles();
      const target = { layout: readLayout(), selector: inspector?.selection() };
      if (tool) {
        setStatus(`Waiting for ${tool}…`);
      }
      const source = tool
        ? await askWorkspaceAgent({
            tool,
            prompt: instructionPrompt(draft, target),
          })
        : draft;
      setProposal({
        ...proposeInstructions(source, target),
        appearance,
        selected,
      });
      setStatus('Review the proposed changes.');
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusy(false);
    }
  };
  const apply = () => {
    clear();
    try {
      const saved = applyProposal(proposal, inspector);
      setStatus(
        saved
          ? 'Changes applied.'
          : 'Changes applied until reload. Could not save the layout.'
      );
      onChange?.();
    } catch (error) {
      setStatus(error.message);
    }
  };
  return el(
    'details',
    { className: 'workspace-instructions' },
    el('summary', null, 'Customize with instructions'),
    el(
      'div',
      { className: 'col' },
      el(
        'select',
        {
          'aria-label': 'Instruction mode',
          value: tool,
          disabled: busy,
          onChange: (event) => {
            clear();
            setTool(event.target.value);
          },
        },
        el('option', { value: '' }, 'Local commands'),
        tools.map((id) => el('option', { key: id, value: id }, id))
      ),
      !tools.length &&
        el(
          'button',
          { type: 'button', disabled: busy, onClick: loadAgents },
          'Find enabled agents'
        ),
      el(
        'p',
        { className: 'meta' },
        tool
          ? `Send your request and the command reference to ${tool}. The agent may use its configured tools and external providers. Review its suggestions before applying.`
          : 'Use one command per line or choose an enabled agent for natural language.'
      ),
      el('textarea', {
        'aria-label': 'Workspace instructions',
        rows: 3,
        value: draft,
        maxLength: 4096,
        disabled: busy,
        placeholder: tool
          ? 'Make the workspace dark with smaller gaps'
          : 'theme dark\ngap 4px',
        onChange: (event) => {
          clear();
          setDraft(event.target.value);
        },
      }),
      el(
        'details',
        null,
        el('summary', null, 'Command reference'),
        el('pre', { style: wrap }, instructionHelp(context))
      ),
      el(
        'button',
        { type: 'button', disabled: busy || !draft.trim(), onClick: preview },
        tool ? `Ask ${tool} for preview` : 'Preview changes'
      ),
      el('div', { role: 'status' }, status),
      proposal &&
        el(
          React.Fragment,
          null,
          proposal.selector && el('code', { style: wrap }, proposal.selector),
          currentSettings(proposal),
          el('pre', { style: wrap }, proposal.commands.join('\n')),
          el('button', { type: 'button', onClick: apply }, 'Apply changes'),
          el('button', { type: 'button', onClick: clear }, 'Discard preview')
        )
    )
  );
};

const currentSettings = (proposal) =>
  el(
    'details',
    null,
    el('summary', null, 'Current settings'),
    el(
      'pre',
      { style: wrap },
      JSON.stringify(
        {
          ...proposal.appearance,
          selected: proposal.selected,
          layout: proposal.layout && JSON.parse(proposal.originalLayout),
        },
        null,
        2
      )
    )
  );
