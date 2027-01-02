import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  arrangeBlocks,
  layoutGroups,
  moveBlock,
  normalizeLayout,
  readLayout,
  setLayout,
  subscribeLayout,
} from '../src/web/workspace-layout-model.js';

test('layout migration retains known choices and recovers required blocks', () => {
  const layout = normalizeLayout({
    header: { hidden: ['workspace', 'brand', 'theme', 'theme', 'missing'] },
    chat: {
      order: ['conversation', 'conversation', 'old'],
      hidden: ['conversation'],
    },
    navigation: { order: 'contacts', hidden: 42 },
    settings: { order: ['privacy', 'appearance'] },
    future: {},
  });
  assert.deepEqual(layout.header.hidden, ['brand', 'theme']);
  assert.deepEqual(layout.chat, {
    order: ['conversation', 'side'],
    hidden: [],
  });
  assert.deepEqual(layout.navigation, normalizeLayout().navigation);
  assert.equal(layout.future, undefined);
  assert.deepEqual(layout.settings.order.slice(0, 2), [
    'privacy',
    'appearance',
  ]);
  assert.equal(
    layout.settings.order.length,
    Object.keys(layoutGroups.settings.blocks).length
  );
});

test('moving, removing and restoring keep keyed children and alert slots intact', () => {
  const header = { key: 'header' };
  const body = { key: 'body' };
  const alert = { key: 'alert' };
  const items = [header, alert, null, body];
  const group = normalizeLayout().operator;
  const moved = moveBlock(group, 'body', 0);
  assert.equal(moveBlock(group, 'body', 2), group);
  assert.equal(moveBlock(group, 'missing', 0), group);
  assert.deepEqual(arrangeBlocks(moved, items), [body, alert, null, header]);
  assert.equal(arrangeBlocks(moved, items)[0], body);
  assert.deepEqual(arrangeBlocks(group, items), items);
  const directory = normalizeLayout({
    directory: { hidden: ['top'] },
  }).directory;
  const controls = [{ key: 'top' }, { key: 'q' }];
  assert.deepEqual(arrangeBlocks(directory, controls), [controls[1]]);
  assert.deepEqual(
    arrangeBlocks(normalizeLayout().directory, controls),
    controls
  );
});

test('layout notifies immediately, saves locally and survives storage failure', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storage = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (name) => storage.get(name),
      setItem: (name, value) => storage.set(name, value),
    },
  });
  let notifications = 0;
  const stop = subscribeLayout(() => notifications++);
  try {
    const input = { actions: { hidden: ['next', 'done'] } };
    assert.equal(setLayout(input), true);
    assert.deepEqual(readLayout().actions.hidden, ['next']);
    const fresh = await import('../src/web/workspace-layout-model.js?reload');
    assert.deepEqual(fresh.readLayout(), readLayout());
    assert.equal(notifications, 1);
    stop();
    Object.defineProperty(globalThis, 'localStorage', { value: null });
    assert.equal(setLayout({}), false);
    assert.equal(notifications, 1);
    assert.deepEqual(readLayout(), normalizeLayout());
  } finally {
    stop();
    if (original) {
      Object.defineProperty(globalThis, 'localStorage', original);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('customized React navigation follows saved order on desktop and phone', async () => {
  const { default: React } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { AppShell } = await import('../src/web/shell/app-shell.js');
  const render = (width) =>
    renderToStaticMarkup(
      React.createElement(AppShell, { width, active: 'chat' }, 'ACTIVE_VIEW')
    );
  try {
    setLayout({
      shell: { order: ['body', 'navigation'] },
      navigation: { order: ['settings', 'profile'], hidden: ['calls'] },
    });
    const desktop = render(1280);
    assert.ok(
      desktop.indexOf('ACTIVE_VIEW') < desktop.indexOf('permanent-drawer')
    );
    assert.match(desktop, /panel-divider on-left/);
    assert.doesNotMatch(desktop, /data-view="calls"/);
    const phone = render(360).split('bottom-nav glass')[1];
    assert.match(
      phone,
      /data-view="settings".*data-view="profile".*data-view="chat"/
    );
    setLayout({
      navigation: {
        hidden: Object.keys(layoutGroups.navigation.blocks),
      },
    });
    assert.doesNotMatch(render(360), /data-action="nav-more"/);
    assert.match(render(360), /data-view="chat"/);
    setLayout({ shell: { hidden: ['navigation'] } });
    assert.doesNotMatch(render(1280), /permanent-drawer/);
    assert.match(render(360), /bottom-nav glass/);
  } finally {
    setLayout({});
  }
});
