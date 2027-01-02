import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  componentSelector,
  elementSelector,
  inspectorCss,
  patchRules,
  readRules,
  validSelector,
  validStyle,
} from '../src/web/workspace-inspector-model.js';
import { createPicker } from '../src/web/workspace-inspector-picker.js';

const element = (parentElement, localName, name, view) => {
  const node = {
    parentElement,
    localName,
    children: [],
    classList: name ? [name] : [],
    getAttribute: (key) => (key === 'data-view' ? view : 'private'),
    matches: (part) => part === componentSelector(node).slice(5),
  };
  parentElement?.children.push(node);
  return node;
};

test('local target follows a view and slot, component spans views without message data', () => {
  const body = element(null, 'body');
  const main = element(body, 'main', '', 'chat');
  const list = element(main, 'section', 'history');
  element(list, 'div', 'bubble');
  const target = element(list, 'div', 'bubble');
  const local = elementSelector(target);
  assert.equal(
    local,
    'body > main[data-view="chat"] > section.history > div.bubble:nth-of-type(2)'
  );
  assert.ok(validSelector(local));
  assert.equal(componentSelector(target), 'body div.bubble');
  assert.equal(
    elementSelector(list),
    'body > main[data-view="chat"] > section.history'
  );
});

test('style patches validate atomically and survive reload and individual resets', () => {
  const target = 'body button';
  const styles = { color: '#127faa', margin: '-2px', 'font-family': 'serif' };
  const rules = patchRules({}, target, styles);
  assert.deepEqual(
    readRules({ getItem: () => JSON.stringify(rules) }, 'test'),
    rules
  );
  assert.match(inspectorCss(rules), /:not\(\[data-workspace-editor\]/);
  assert.match(inspectorCss(rules), /color:#127faa !important/);
  assert.equal(
    patchRules(rules, target, { padding: '8px', color: 'url(x)' }),
    null
  );
  assert.deepEqual(patchRules(rules, target, { color: null }), {
    [target]: { margin: '-2px', 'font-family': 'serif' },
  });
  assert.deepEqual(
    patchRules(rules, target, {
      color: null,
      margin: null,
      'font-family': null,
    }),
    {}
  );
});

test('invalid selectors, arbitrary declarations and disabled storage fail closed', () => {
  for (const selector of [
    'body *',
    'body a,button',
    'html',
    'body a{}',
    'body button[title="x"]',
  ]) {
    assert.equal(validSelector(selector), false);
  }
  for (const [key, value] of [
    ['padding', '-1px'],
    ['gap', '3px;display:none'],
    ['font-size', '99px'],
    ['color', '#abc'],
    ['constructor', 'red'],
    ['display', 'none'],
  ]) {
    assert.equal(validStyle(key, value), false);
  }
  for (const raw of [
    '{',
    '{"body a":{"color":"url(x)"}}',
    '{"body a,button":{"margin":"2px"}}',
  ]) {
    assert.deepEqual(readRules({ getItem: () => raw }, 'test'), {});
  }
  assert.deepEqual(
    readRules(
      {
        getItem: () => {
          throw new Error('denied');
        },
      },
      'test'
    ),
    {}
  );
});

test('picking captures one click without triggering the action and Escape cancels', () => {
  const listeners = new Map();
  const defaultView = {
    AbortController,
    addEventListener: (type, fn, { signal }) => {
      listeners.set(type, fn);
      signal.addEventListener('abort', () => listeners.delete(type));
    },
  };
  const button = {
    ownerDocument: { defaultView, body: { contains: () => true } },
    setAttribute() {},
    focus() {},
  };
  const target = {
    closest: () => null,
    setAttribute() {},
    removeAttribute() {},
  };
  const selected = [];
  const picker = createPicker(button, (item) => selected.push(item));
  let prevented = false;
  let stopped = false;
  const event = {
    target,
    type: 'click',
    preventDefault: () => {
      prevented = true;
    },
    stopImmediatePropagation: () => {
      stopped = true;
    },
  };
  button.onclick();
  listeners.get('click')(event);
  assert.ok(prevented && stopped);
  assert.deepEqual(selected, [target]);
  assert.equal(listeners.size, 0);
  button.onclick();
  listeners.get('keydown')({ ...event, type: 'keydown', key: 'Escape' });
  assert.deepEqual(selected, [target]);
  assert.equal(listeners.size, 0);
  picker.cancel();
});
