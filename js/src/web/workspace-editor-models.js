import {
  readFile,
  subscribeFiles,
  validateFileName,
  writeFile,
} from './workspace-files.js';

let instance = 0;

// Even when the browser denies storage, allow scratch work and downloads.
const exists = (name) => {
  try {
    return readFile(name) !== null;
  } catch {
    return false;
  }
};

const refreshFile = (file) => {
  const text = readFile(file.name);
  if (!file.dirty && text !== null && text !== file.saved) {
    file.saved = text;
    file.model.setValue(text);
    file.baseline = file.model.getAlternativeVersionId();
    file.dirty = false;
  }
  file.changed = text !== file.saved;
};

// Keep models alive across tab switches so undo and cursor state are per file.
export const editorDocuments = (editor, monaco, render) => {
  const directory = `/workspace-${++instance}/`;
  const files = new Map();
  let current;
  let saving;
  const select = (file) => {
    if (current === file) {
      editor.focus();
      return;
    }
    if (current) {
      current.view = editor.saveViewState();
    }
    current = file;
    editor.setModel(file.model);
    if (file.view) {
      editor.restoreViewState(file.view);
    }
    render();
    editor.focus();
  };

  const create = (name, text, saved) => {
    validateFileName(name);
    if (files.has(name)) {
      throw new Error('This file is already open.');
    }
    const uri = monaco.Uri.from({ scheme: 'inmemory', path: directory + name });
    const model = monaco.editor.createModel(text, undefined, uri);
    const file = {
      name,
      model,
      saved,
      dirty: saved === null && text !== '',
      changed: false,
    };
    file.baseline = file.dirty ? null : model.getAlternativeVersionId();
    model.onDidChangeContent(() => {
      const dirty = model.getAlternativeVersionId() !== file.baseline;
      if (file.dirty !== dirty) {
        file.dirty = dirty;
        render();
      }
    });
    files.set(name, file);
    select(file);
    return file;
  };

  const openFile = (name) => {
    if (files.has(name)) {
      select(files.get(name));
      return;
    }
    const text = readFile(name);
    if (text === null) {
      throw new Error('File no longer exists.');
    }
    create(name, text, text);
  };

  const newFile = (name, text = '') => {
    if (readFile(name) !== null) {
      throw new Error('File already exists. Open it or choose a new name.');
    }
    create(name, text, null);
  };

  const save = (name = current.name) => {
    const original = current;
    const copy = name !== original.name;
    if (copy && files.has(name)) {
      throw new Error('This file is already open.');
    }
    const text = original.model.getValue(undefined, true);
    saving = name;
    try {
      writeFile(name, text, { expected: copy ? null : original.saved });
    } finally {
      saving = undefined;
    }
    if (copy) {
      create(name, text, text);
      files.delete(original.name);
      original.model.dispose();
      render();
    } else {
      Object.assign(original, {
        saved: text,
        baseline: original.model.getAlternativeVersionId(),
        dirty: false,
        changed: false,
      });
      render();
    }
  };

  const close = (discard = false) => {
    if (current.dirty && !discard) {
      throw new Error('Unsaved changes');
    }
    const old = current;
    files.delete(old.name);
    current = undefined;
    editor.setModel(null);
    old.model.dispose();
    if (files.size) {
      select(files.values().next().value);
    } else {
      scratch();
    }
  };

  const scratch = () => {
    let index = 1;
    let name;
    do {
      name = `untitled-${index++}.txt`;
    } while (files.has(name) || exists(name));
    create(name, '', null);
  };

  const unsubscribe = subscribeFiles((name) => {
    if (name === saving) {
      return;
    }
    for (const file of files.values()) {
      if (!name || file.name === name) {
        refreshFile(file);
      }
    }
    render();
  });

  return {
    get current() {
      return current;
    },
    files,
    isDirty: () => [...files.values()].some((file) => file.dirty),
    scratch,
    openFile,
    newFile,
    save,
    close,
    dispose() {
      unsubscribe();
      editor.setModel(null);
      for (const file of files.values()) {
        file.model.dispose();
      }
      files.clear();
    },
  };
};
