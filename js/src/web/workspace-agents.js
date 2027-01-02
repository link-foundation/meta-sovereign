import React, { useEffect, useRef, useState } from 'react';
import { createBrowserLinoFetch } from './connection-prefs.js';
import { useT } from './i18n.js';
import {
  agentPrompt,
  finishAgentTurn,
  newAgentThread,
  startAgentTurn,
} from './workspace-agents-model.js';

const el = React.createElement;
const openEvent = 'ms-workspace-agents';
const localFetch = createBrowserLinoFetch((...args) =>
  globalThis.fetch(...args)
);

const request = async (input) => {
  const host = globalThis.location?.hostname;
  if (!['localhost', '127.0.0.1', '[::1]'].includes(host)) {
    throw new Error('Open the local app to use Agent Commander.');
  }
  const response = await localFetch('/api/workspace-agents', {
    mode: 'same-origin',
    // WebKit can send an opaque Origin on POST under the page's no-referrer policy.
    referrerPolicy: 'same-origin',
    redirect: 'error',
    cache: 'no-store',
    ...(input && {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    }),
  });
  const result = await response.json();
  if (!response.ok || result?.ok !== true) {
    const error = new Error(result?.error || 'Agent Commander unavailable.');
    error.rejected = [400, 403, 409, 423, 503].includes(response.status);
    throw error;
  }
  return result;
};

export const workspaceAgentTools = async () => {
  const { tools } = await request();
  if (!Array.isArray(tools) || !tools.length) {
    throw new Error('No agent tools configured.');
  }
  return tools;
};

export const askWorkspaceAgent = async ({
  tool = 'codex',
  model = '',
  prompt,
}) => {
  const { reply } = await request({ tool, model, prompt });
  if (typeof reply !== 'string' || !reply.trim()) {
    throw new Error('No confirmed agent reply.');
  }
  return reply;
};

export const openWorkspaceAgents = ({ draft = '' } = {}) =>
  globalThis.dispatchEvent(
    new globalThis.CustomEvent(openEvent, { detail: draft })
  );

const Transcript = ({ thread }) => {
  const t = useT();
  const log = useRef(null);
  const follow = useRef(true);
  useEffect(() => {
    const node = log.current;
    if (follow.current || thread.pending) {
      node.scrollTop = node.scrollHeight;
    }
  }, [thread.pending, thread.turns]);
  const onScroll = () => {
    const node = log.current;
    follow.current =
      node.scrollHeight - node.scrollTop - node.clientHeight < 32;
  };
  return el(
    'div',
    {
      ref: log,
      onScroll,
      className: 'agent-transcript',
      role: 'log',
      tabIndex: 0,
    },
    thread.turns.map(({ question, reply }, index) =>
      el(
        'article',
        { key: index },
        el('strong', null, t('agents.you')),
        el('p', null, question),
        el('strong', null, thread.tool),
        el('p', null, reply)
      )
    ),
    thread.pending &&
      el('p', null, thread.pending, el('br'), t('agents.pending')),
    thread.error && el('p', { role: 'alert' }, thread.error)
  );
};

const useConfiguredTools = (opened, dialog) => {
  const [tools, configure] = useState(null);
  useEffect(() => {
    if (!opened) {
      return undefined;
    }
    dialog.current.showModal();
    let live = true;
    configure(null);
    let timer;
    const load = async (delay) => {
      try {
        const value = await workspaceAgentTools();
        if (live) {
          configure(value);
        }
      } catch {
        if (live) {
          configure([]);
          timer = globalThis.setTimeout(
            () => load(Math.min(delay * 2, 60000)),
            delay
          );
        }
      }
    };
    load(2000);
    return () => {
      live = false;
      globalThis.clearTimeout(timer);
    };
  }, [opened]);
  return tools;
};

export const WorkspaceAgents = () => {
  const t = useT();
  const dialog = useRef(null);
  const [threads, setThreads] = useState([newAgentThread()]);
  const [active, select] = useState(0);
  const [opened, show] = useState(false);
  const tools = useConfiguredTools(opened, dialog);
  const thread = threads[active];
  const tool = thread.tool || tools?.[0] || '';
  const prompt = agentPrompt(thread);
  const busy = threads.some((item) => item.pending);
  const fixed = Boolean(thread.pending || thread.turns.length);
  const update = (change) =>
    setThreads((items) =>
      items.map((item, index) => (index === active ? change(item) : item))
    );
  const edit = (key) => (event) => {
    const value = event.target.value;
    update((item) => ({ ...item, [key]: value }));
  };
  const create = (draft) => {
    select(threads.length);
    setThreads((items) => [...items, newAgentThread(draft)]);
  };
  useEffect(() => {
    const onOpen = ({ detail }) => {
      if (detail) {
        create(detail);
      }
      show(true);
    };
    globalThis.addEventListener(openEvent, onOpen);
    return () => globalThis.removeEventListener(openEvent, onOpen);
  }, [threads.length]);
  const send = async () => {
    const input = { prompt, tool, model: thread.model.trim() };
    update((item) => startAgentTurn({ ...item, tool }));
    try {
      const reply = await askWorkspaceAgent(input);
      update((item) => finishAgentTurn(item, reply));
    } catch (error) {
      const message = error.rejected ? error.message : t('agents.uncertain');
      update((item) => finishAgentTurn(item, null, message));
    }
  };
  const title = t('agents.title');
  return el(
    'dialog',
    {
      ref: dialog,
      className: 'workspace-agents',
      'aria-label': title,
      onClose: () => show(false),
    },
    el(
      'div',
      { className: 'row' },
      el('strong', null, title),
      el(
        'select',
        {
          'aria-label': t('agents.thread'),
          value: active,
          onChange: (event) => select(Number(event.target.value)),
        },
        threads.map((item, index) =>
          el(
            'option',
            { key: index, value: index },
            `#${index + 1} ${(item.turns[0]?.question || item.draft).slice(0, 36)}`
          )
        )
      ),
      el('button', { onClick: () => create('') }, t('agents.new')),
      el('button', { onClick: () => dialog.current.close() }, t('agents.close'))
    ),
    el(
      'small',
      { role: 'status' },
      tools?.length
        ? t('agents.hint')
        : tools
          ? t('agents.setup')
          : t('agents.check')
    ),
    el(
      'div',
      { className: 'row' },
      el(
        'select',
        {
          value: tool,
          disabled: fixed,
          onChange: edit('tool'),
          'aria-label': t('agents.tool'),
        },
        tools?.map((id) => el('option', { key: id }, id))
      ),
      el('input', {
        value: thread.model,
        disabled: fixed,
        maxLength: 128,
        onChange: edit('model'),
        placeholder: t('agents.model'),
        'aria-label': t('agents.model'),
      })
    ),
    el(Transcript, { key: active, thread }),
    el('textarea', {
      rows: 4,
      value: thread.draft,
      onChange: edit('draft'),
      'aria-label': t('agents.prompt'),
      placeholder: t('agents.prompt'),
    }),
    el(
      'div',
      { className: 'row' },
      el('small', null, `${prompt.length} / 32000`),
      el(
        'button',
        {
          className: 'primary',
          onClick: send,
          disabled:
            busy ||
            !tools?.includes(tool) ||
            !thread.draft.trim() ||
            prompt.length > 32000,
        },
        t('common.send')
      )
    )
  );
};
