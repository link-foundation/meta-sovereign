import { getLocalStorage } from '../storage/local-storage.js';
import * as files from './workspace-files.js';
import { executeCommand, terminalText } from './workspace-terminal-shell.js';

const SIZE_KEY = 'metaSovereign.workspace.terminalFontSize';
const sizes = [11, 12, 13, 14, 16, 18, 20, 24];
const fontFamily = 'ui-monospace, "Cascadia Mono", Consolas, monospace';

function element(parent, tag, text = '') {
  const child = document.createElement(tag);
  child.textContent = text;
  parent.append(child);
  return child;
}

function fontSize() {
  try {
    const saved = Number(getLocalStorage()?.getItem(SIZE_KEY));
    if (sizes.includes(saved)) {
      return saved;
    }
  } catch {
    // Storage can be restricted even when the getter succeeds.
  }
  return 14;
}

function theme(host) {
  const style = window.getComputedStyle(host);
  return { background: style.backgroundColor, foreground: style.color };
}

function connectPrompt(term, input) {
  const history = [];
  let index = 0;
  let draft = '';
  const clear = () => term.write('\x1b[2J\x1b[3J\x1b[H');
  const submit = (line) => {
    term.writeln(`$ ${terminalText(line)}`);
    input.value = '';
    draft = '';
    if (line.trim() && history.at(-1) !== line) {
      history.push(line);
      if (history.length > 100) {
        history.shift();
      }
    }
    index = history.length;
    try {
      const result = executeCommand(line, files, history);
      if (result.clear) {
        clear();
      } else if (result.output) {
        const output = result.output;
        if (output.length > 64000) {
          term.writeln(`${output.slice(0, 64000)}\n[Display truncated]`);
        } else if (output.endsWith('\n')) {
          term.write(output);
        } else {
          term.writeln(output);
        }
      }
    } catch (error) {
      term.writeln(terminalText(error.message));
    }
    term.scrollToBottom();
  };
  input.addEventListener('keydown', (event) => {
    if (event.isComposing) {
      return;
    }
    event.stopPropagation();
    const { key, ctrlKey } = event;
    if (key === 'Enter') {
      submit(input.value);
    } else if (key === 'ArrowUp' || key === 'ArrowDown') {
      if (index === history.length) {
        draft = input.value;
      }
      const next = index + (key === 'ArrowUp' ? -1 : 1);
      index = Math.min(history.length, Math.max(0, next));
      input.value = history[index] ?? draft;
      input.setSelectionRange(input.value.length, input.value.length);
    } else if (ctrlKey && key === 'l') {
      clear();
    } else if (
      ctrlKey &&
      key === 'c' &&
      input.selectionStart === input.selectionEnd
    ) {
      term.writeln(`$ ${terminalText(input.value)}^C`);
      input.value = '';
      index = history.length;
    } else {
      return;
    }
    event.preventDefault();
  });
  return { submit, clear };
}

export function mountWorkspaceTerminal(
  container,
  { Terminal, FitAddon, openTerminal }
) {
  const root = element(container, 'section');
  root.className = 'workspace-terminal';
  root.style.fontFamily = fontFamily;
  const toolbar = element(root, 'div');
  toolbar.className = 'workspace-terminal-tools';
  element(toolbar, 'span', 'Browser shell · editor files only');
  const size = element(toolbar, 'select');
  size.setAttribute('aria-label', 'Terminal font size');
  const initialSize = fontSize();
  for (const value of sizes) {
    const option = element(size, 'option', `${value} px`);
    option.value = String(value);
    option.selected = value === initialSize;
  }
  const help = element(toolbar, 'button', 'Help');
  const clear = element(toolbar, 'button', 'Clear');
  help.type = clear.type = 'button';
  const host = element(root, 'div');
  host.className = 'workspace-terminal-output';
  const prompt = element(root, 'form');
  element(prompt, 'span', '$');
  // Native editing keeps selections, IMEs and touch keyboards working and
  // prevents pasted newlines from submitting additional commands.
  const input = element(prompt, 'input');
  input.setAttribute('aria-label', 'Workspace command');
  input.autocomplete = 'off';
  input.autocapitalize = 'off';
  input.spellcheck = false;
  input.enterKeyHint = 'send';
  input.maxLength = 4096;
  input.placeholder = 'Type help for commands';
  element(prompt, 'button', 'Run').type = 'submit';
  const term = new Terminal({
    disableStdin: true,
    convertEol: true,
    scrollback: 3000,
    fontFamily,
    fontSize: initialSize,
    theme: theme(host),
    screenReaderMode: true,
  });
  const fit = new FitAddon();
  term.loadAddon(fit);
  term.open(host);
  const refresh = () => {
    term.options.theme = theme(host);
    term.options.fontSize = Number(size.value);
    input.style.fontSize = `${size.value}px`;
    fit.fit();
  };
  const resize = new window.ResizeObserver(() => fit.fit());
  resize.observe(host);
  const observer = new window.MutationObserver(refresh);
  observer.observe(document.documentElement, { attributes: true });
  refresh();
  term.writeln('\x1b[?25lTry echo "hello" > hello.txt then cat hello.txt');
  if (openTerminal) {
    const open = element(toolbar, 'button', 'Open desktop shell…');
    open.type = 'button';
    open.onclick = async () => {
      open.disabled = true;
      try {
        const state = await openTerminal();
        if (state === 'unavailable') {
          term.writeln('Local shell unavailable.');
        }
      } catch {
        term.writeln('Could not open the local shell.');
      } finally {
        open.disabled = false;
      }
    };
  }
  const commands = connectPrompt(term, input);
  prompt.onsubmit = (event) => {
    event.preventDefault();
    commands.submit(input.value);
    input.focus();
  };
  size.onchange = () => {
    refresh();
    try {
      getLocalStorage()?.setItem(SIZE_KEY, size.value);
    } catch {
      // The current session can still use the chosen size.
    }
    input.focus();
  };
  help.onclick = () => {
    const draft = input.value;
    commands.submit('help');
    input.value = draft;
    input.focus();
  };
  clear.onclick = () => {
    commands.clear();
    input.focus();
  };
  host.onclick = () => {
    if (!term.hasSelection()) {
      input.focus();
    }
  };
  input.focus();
  return () => {
    resize.disconnect();
    observer.disconnect();
    term.dispose();
    root.remove();
  };
}
