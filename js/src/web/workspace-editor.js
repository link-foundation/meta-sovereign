import { getLocalStorage } from '../storage/local-storage.js';
import { listFiles } from './workspace-files.js';
import { editorDocuments } from './workspace-editor-models.js';

const storageKey = 'metaSovereign.workspace.editor';
const defaults = {
  theme: 'auto',
  fontSize: 14,
  tabSize: 2,
  wordWrap: 'off',
  minimap: false,
  lineNumbers: 'on',
};

const element = (parent, tag, text = '') => {
  const node = parent.ownerDocument.createElement(tag);
  node.textContent = text;
  parent.append(node);
  return node;
};

const button = (parent, label, action) => {
  const node = element(parent, 'button', label);
  node.type = 'button';
  node.onclick = action;
  return node;
};

const option = (select, value, label) => {
  const node = element(select, 'option', label);
  node.value = value;
};

const settingsPanel = (parent, editor, report) => {
  const panel = element(parent, 'div');
  panel.className = 'workspace-editor-row';
  panel.hidden = true;
  let saved;
  try {
    saved = JSON.parse(getLocalStorage()?.getItem(storageKey) ?? '{}');
  } catch {
    saved = {};
  }
  const fields = new Map();
  const apply = (persist = false) => {
    const values = Object.fromEntries(
      [...fields].map(([key, input]) => [key, input.value])
    );
    const tabSize = Number(values.tabSize);
    const dark = window.getComputedStyle(parent).colorScheme !== 'light';
    editor.updateOptions({
      ...values,
      theme: values.theme === 'auto' ? (dark ? 'vs-dark' : 'vs') : values.theme,
      fontSize: Number(values.fontSize),
      minimap: { enabled: values.minimap === 'true' },
      tabSize,
      detectIndentation: false,
    });
    editor.getModel()?.updateOptions({ tabSize });
    if (persist) {
      try {
        getLocalStorage().setItem(storageKey, JSON.stringify(values));
      } catch {
        report('Editor preferences could not be saved.');
      }
    }
  };
  const field = (key, label, choices) => {
    const input = element(element(panel, 'label', label), 'select');
    for (const [value, title] of choices) {
      option(input, value, title);
    }
    input.value = saved?.[key] ?? defaults[key];
    if (input.selectedIndex < 0) {
      input.value = defaults[key];
    }
    input.onchange = () => apply(true);
    fields.set(key, input);
  };
  field('theme', 'Theme', [
    ['auto', 'App'],
    ['vs-dark', 'Dark'],
    ['vs', 'Light'],
    ['hc-black', 'High contrast dark'],
    ['hc-light', 'High contrast light'],
  ]);
  field(
    'fontSize',
    'Font',
    [10, 12, 14, 16, 18, 20, 24, 28, 32].map((n) => [n, `${n}px`])
  );
  field(
    'tabSize',
    'Indent',
    [2, 4, 8].map((n) => [n, `${n} spaces`])
  );
  const toggle = [
    ['on', 'On'],
    ['off', 'Off'],
  ];
  field('wordWrap', 'Wrap', toggle);
  field('lineNumbers', 'Line numbers', toggle);
  field('minimap', 'Minimap', [
    ['true', 'On'],
    ['false', 'Off'],
  ]);
  button(panel, 'Reset editor', () => {
    for (const [key, input] of fields) {
      input.value = defaults[key];
    }
    apply(true);
  });
  apply();
  const observer = new window.MutationObserver(() => apply());
  observer.observe(parent.ownerDocument.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme', 'style'],
  });
  const subscription = editor.onDidChangeModel(() => apply());
  return {
    panel,
    dispose() {
      observer.disconnect();
      subscription.dispose();
    },
  };
};

const fileTransfer = (row, docs, report) => {
  const input = element(row, 'input');
  input.type = 'file';
  input.hidden = true;
  input.onchange = async () => {
    const file = input.files[0];
    input.value = '';
    if (!file) {
      return;
    }
    try {
      if (file.size > 5 * 1024 * 1024) {
        throw new Error('Choose a text file up to 5 MiB.');
      }
      const text = new TextDecoder('utf-8', {
        fatal: true,
        ignoreBOM: true,
      }).decode(await file.arrayBuffer());
      if (text.includes('\0')) {
        throw new Error('Choose a UTF-8 text file.');
      }
      if (row.isConnected) {
        docs.newFile(file.name, text);
      }
    } catch (error) {
      report(error.message);
    }
  };
  button(row, 'Import', () => input.click());
  button(row, 'Download', () => {
    const link = row.ownerDocument.createElement('a');
    link.download = docs.current.name.split('/').pop();
    link.href = URL.createObjectURL(
      new window.Blob([docs.current.model.getValue(undefined, true)], {
        type: 'text/plain;charset=utf-8',
      })
    );
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
};

const fileForm = (form, docs, editor, attempt) => {
  const name = element(form, 'input');
  name.placeholder = 'File name';
  name.setAttribute('aria-label', 'File name');
  name.required = true;
  const submit = element(form, 'button');
  submit.type = 'submit';
  button(form, 'Cancel', () => {
    form.hidden = true;
    editor.focus();
  });
  const showForm = (action) => {
    submit.textContent = action;
    form.hidden = false;
    name.disabled = name.hidden = action === 'Discard edits';
    name.value = action === 'Save as' ? docs.current.name : '';
    const target = docs.current;
    form.onsubmit = (event) => {
      event.preventDefault();
      attempt(() => {
        if (target !== docs.current) {
          throw new Error('File selection changed. Try again.');
        }
        if (action === 'New file') {
          docs.newFile(name.value);
        } else if (action === 'Save as') {
          docs.save(name.value);
        } else {
          docs.close(true);
        }
        form.hidden = true;
      });
    };
    if (!name.hidden) {
      name.focus();
      name.select();
    }
  };

  return showForm;
};

export const mountEditor = (host, monaco) => {
  const root = element(host, 'div');
  root.className = 'workspace-editor';
  const row = element(root, 'div');
  row.className = 'workspace-editor-row';
  const picker = element(row, 'select');
  picker.setAttribute('aria-label', 'Open workspace file');
  const form = element(root, 'form');
  form.className = 'workspace-editor-row';
  form.hidden = true;
  const tabs = element(root, 'div');
  tabs.className = 'workspace-editor-tabs';
  const canvas = element(root, 'div');
  canvas.className = 'workspace-editor-canvas';
  const status = element(root, 'div');
  status.setAttribute('role', 'status');
  const report = (message) => {
    status.textContent = message;
  };
  const editor = monaco.editor.create(canvas, {
    model: null,
    automaticLayout: true,
    scrollBeyondLastLine: false,
    ariaLabel: 'Workspace text editor',
  });
  const settings = settingsPanel(root, editor, report);
  root.insertBefore(settings.panel, tabs);
  const attempt = (action) => {
    try {
      action();
    } catch (error) {
      report(error.message);
    }
  };
  const language = element(
    element(settings.panel, 'label', 'Language'),
    'select'
  );
  language.setAttribute('aria-label', 'Language');
  for (const id of monaco.languages
    .getLanguages()
    .map(({ id }) => id)
    .sort()) {
    option(language, id, id);
  }
  language.onchange = () => {
    monaco.editor.setModelLanguage(docs.current.model, language.value);
    render();
  };
  let selectedFile;
  const render = () => {
    const current = docs.current;
    if (current !== selectedFile) {
      form.hidden = true;
      selectedFile = current;
    }
    language.value = current.model.getLanguageId();
    tabs.replaceChildren();
    for (const file of docs.files.values()) {
      const tab = button(
        tabs,
        `${file.name}${file.dirty ? ' •' : ''}${file.changed ? ' !' : ''}`,
        () => docs.openFile(file.name)
      );
      tab.setAttribute('aria-pressed', String(file === current));
      tab.title = file.name;
      if (file === current) {
        tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        button(tabs, 'Close file', () => {
          if (current.dirty) {
            showForm('Discard edits');
          } else {
            attempt(() => docs.close());
          }
        });
      }
    }
    picker.replaceChildren();
    option(picker, '', 'Open local file…');
    try {
      for (const file of listFiles()) {
        option(picker, file, file);
      }
    } catch (error) {
      report(error.message);
      return;
    }
    report(
      current.changed
        ? 'File changed or removed elsewhere. Save as a new file or close to discard.'
        : `${current.model.getLanguageId()} · ${current.dirty || current.saved === null ? 'Unsaved · Save stores a browser copy' : 'Saved in this browser'}`
    );
  };
  const docs = editorDocuments(editor, monaco, render);
  const showForm = fileForm(form, docs, editor, attempt);
  picker.onchange = () => {
    const selected = picker.value;
    picker.value = '';
    if (selected) {
      attempt(() => docs.openFile(selected));
    }
  };
  button(row, 'New', () => showForm('New file'));
  const save = () => attempt(() => docs.save());
  button(row, 'Save', save);
  button(row, 'Save as', () => showForm('Save as'));
  fileTransfer(row, docs, report);
  const toggle = button(row, 'Settings', () => {
    settings.panel.hidden = !settings.panel.hidden;
    toggle.setAttribute('aria-expanded', String(!settings.panel.hidden));
  });
  toggle.setAttribute('aria-expanded', 'false');
  editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, save);
  const warn = (event) => {
    if (docs.isDirty()) {
      event.preventDefault();
      event.returnValue = true;
    }
  };
  docs.scratch();
  window.addEventListener('beforeunload', warn);
  return {
    focus: () => editor.focus(),
    openFile: docs.openFile,
    isDirty: docs.isDirty,
    dispose() {
      window.removeEventListener('beforeunload', warn);
      settings.dispose();
      docs.dispose();
      editor.dispose();
      root.remove();
    },
  };
};
