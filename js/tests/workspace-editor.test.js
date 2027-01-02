import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  deleteFile,
  listFiles,
  readFile,
  subscribeFiles,
  writeFile,
} from '../src/web/workspace-files.js';
import { editorDocuments } from '../src/web/workspace-editor-models.js';

function setup(t) {
  const descriptor = Object.getOwnPropertyDescriptor(
    globalThis,
    'localStorage'
  );
  const data = new Map([['theme', 'dark']]);
  const storage = {
    get length() {
      return data.size;
    },
    key: (index) => [...data.keys()][index],
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  };
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: storage,
  });
  t.after(() => {
    if (descriptor) {
      Object.defineProperty(globalThis, 'localStorage', descriptor);
    } else {
      delete globalThis.localStorage;
    }
  });
  return storage;
}

function model(text, _, uri) {
  let change;
  let version = 1;
  return {
    uri,
    getAlternativeVersionId: () => version,
    getValue: () => text,
    setValue(value) {
      version++;
      text = value;
      change();
    },
    onDidChangeContent(fn) {
      change = fn;
    },
    dispose() {
      this.disposed = true;
    },
  };
}

function documents(t) {
  const editor = {
    setModel() {},
    focus() {},
    saveViewState: () => ({ line: 7 }),
    restoreViewState: (state) => assert.equal(state.line, 7),
  };
  const docs = editorDocuments(
    editor,
    {
      Uri: { from: (uri) => uri },
      editor: { createModel: model },
    },
    () => {}
  );
  t.after(() => docs.dispose());
  return docs;
}

test('workspace files isolate storage, validate relative names and support append', (t) => {
  setup(t);
  const events = [];
  const stop = subscribeFiles((name) => events.push(name));
  for (const invalid of [
    '',
    ' ',
    '../test',
    '/path',
    'x/./y',
    'a\\b',
    'bad\nname',
    'x'.repeat(256),
  ]) {
    assert.throws(() => writeFile(invalid, ''), /relative/);
  }
  writeFile('a', '');
  assert.equal(readFile('a'), '');
  assert.equal(writeFile('a', '1', { append: true }), '1');
  stop();
  assert.equal(writeFile('a', '2', { append: true }), '12');
  writeFile('src/α.js', 'hello');
  assert.deepEqual(listFiles(), ['a', 'src/α.js']);
  assert.equal(deleteFile('a'), true);
  assert.equal(deleteFile('a'), false);
  assert.equal(readFile('a'), null);
  assert.deepEqual(events, ['a', 'a']);
});

test('tab selection reuses models, save as updates URI and close guards unsaved edits', (t) => {
  setup(t);
  const docs = documents(t);
  docs.scratch();
  const first = docs.current.model;
  first.setValue('draft');
  docs.newFile('other');
  assert.equal(docs.isDirty(), true);
  docs.openFile('untitled-1.txt');
  assert.equal(docs.current.model, first);
  assert.throws(() => docs.close(), /Unsaved/);
  docs.save('src/test.js');
  assert.match(docs.current.model.uri.path, /src\/test\.js$/);
  assert.equal(first.disposed, true);
  assert.equal(readFile('src/test.js'), 'draft');
  assert.equal(docs.isDirty(), false);
  docs.close();
  assert.equal(docs.current.name, 'other');
});

test('terminal writes refresh clean editors and cannot overwrite dirty edits', (t) => {
  setup(t);
  const docs = documents(t);
  writeFile('file', 'initial');
  docs.openFile('file');
  writeFile('file', 'fresh');
  assert.equal(docs.current.model.getValue(), 'fresh');
  assert.equal(docs.isDirty(), false);
  docs.current.model.setValue('editor');
  writeFile('file', 'terminal');
  assert.equal(docs.current.changed, true);
  assert.throws(() => docs.save(), /changed/);
  assert.equal(readFile('file'), 'terminal');
  assert.equal(docs.current.model.getValue(), 'editor');
  docs.save('copy');
  assert.equal(readFile('copy'), 'editor');
  deleteFile('copy');
  assert.throws(() => docs.save(), /changed/);
});

test('failed writes leave edits intact and never notify subscribers', (t) => {
  const storage = setup(t);
  const docs = documents(t);
  docs.newFile('notes', 'imported');
  const stop = subscribeFiles(() => assert.fail('unexpected notification'));
  t.after(stop);
  storage.setItem = () => {
    throw new Error('quota');
  };
  assert.throws(() => docs.save(), /quota/);
  assert.equal(docs.isDirty(), true);
  assert.equal(readFile('notes'), null);
});
