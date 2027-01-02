import React, { useLayoutEffect, useRef, useState } from 'react';

const el = React.createElement;

// Each tool has its own document for runtime styles, but shares this
// origin's workspace files. Keep mounted tools alive across tab switches.
const connect = (frame) => {
  const source = document.documentElement;
  const target = frame.contentDocument.documentElement;
  const sync = () => {
    target.lang = source.lang;
    target.dir = source.dir;
    target.style.cssText = source.style.cssText;
    for (const key of Object.keys(target.dataset)) {
      if (!(key in source.dataset)) {
        delete target.dataset[key];
      }
    }
    Object.assign(target.dataset, source.dataset);
  };
  sync();
  const dispose = frame.contentWindow.mountWorkspaceTool(
    globalThis.metaSovereignShell?.openTerminal
  );
  const observer = new window.MutationObserver(sync);
  observer.observe(source, { attributes: true });
  return () => {
    observer.disconnect();
    dispose();
  };
};

export const WorkspaceTool = ({ name }) => {
  const disconnect = useRef(null);
  const [attempt, retry] = useState(0);
  const [status, report] = useState('loading');
  useLayoutEffect(() => () => disconnect.current?.(), []);
  const ready = (event) => {
    try {
      disconnect.current?.();
      disconnect.current = connect(event.currentTarget);
      report('ready');
    } catch {
      report('unavailable');
    }
  };
  if (status === 'unavailable') {
    return el(
      'button',
      {
        type: 'button',
        onClick: () => {
          retry(attempt + 1);
          report('loading');
        },
      },
      'Tool unavailable. Retry'
    );
  }
  return el(
    React.Fragment,
    null,
    status === 'loading' && el('div', { role: 'status' }, 'Loading…'),
    el('iframe', {
      key: attempt,
      src: new URL(`./${name}.html`, import.meta.url).href,
      className: 'workspace-tool',
      title: name === 'monaco' ? 'Monaco editor' : 'Workspace terminal',
      onLoad: ready,
    })
  );
};
