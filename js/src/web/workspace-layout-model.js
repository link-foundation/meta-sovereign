import { getLocalStorage } from '../storage/local-storage.js';
import { navItems } from './nav-items.js';

const key = 'meta-sovereign.workspace.layout.v1';
const navigation = Object.fromEntries(
  navItems.map(([id]) => [id, id[0].toUpperCase() + id.slice(1)])
);

// Only named application blocks can be changed. Keep content, recovery,
// and the way back to the editor available even after a malformed import.
export const layoutGroups = {
  shell: {
    label: 'Workspace columns',
    blocks: { navigation: 'Navigation', body: 'Active view' },
    required: ['body'],
  },
  chat: {
    label: 'Chat columns',
    blocks: { side: 'Directory', conversation: 'Conversation' },
    required: ['conversation'],
  },
  navigation: {
    label: 'Navigation',
    blocks: { ...navigation, cv: 'CV sync', greetings: 'Stickers' },
    required: ['chat'],
  },
  header: {
    label: 'Header',
    blocks: {
      brand: 'Workspace name',
      mode: 'Connection status',
      tutorial: 'Tutorial',
      lang: 'Language',
      'sign-out': 'Sign out',
      workspace: 'Workspace editor',
      theme: 'Theme',
    },
    required: ['mode', 'sign-out', 'workspace'],
  },
  directory: {
    label: 'Chat directory',
    blocks: {
      top: 'Title and tools',
      q: 'Search',
      provider: 'Provider',
      apps: 'Apps',
      people: 'People',
      f: 'Folders',
      kinds: 'Chat types',
      fu: 'Folder updates',
      stories: 'Stories',
      birthdays: 'Birthdays',
    },
    required: ['q', 'provider', 'f', 'kinds'],
  },
  operator: {
    label: 'Operator',
    blocks: { header: 'Toolbar', body: 'Conversation' },
    required: ['header', 'body'],
  },
  actions: {
    label: 'Operator actions',
    blocks: { provider: 'Provider', next: 'Next', done: 'Done' },
    required: ['provider', 'done'],
  },
  settings: {
    label: 'Settings cards',
    blocks: {
      connections: 'Open connections',
      appearance: 'Appearance',
      browser: 'Browser',
      diagnostics: 'Diagnostics',
      runner: 'Runner',
      'folder-tabs': 'Folder tabs',
      stories: 'Stories',
      birthdays: 'Birthdays',
      connection: 'Connection',
      operator: 'Operator',
      sending: 'Sending',
      conversation: 'Conversation',
      feedback: 'Feedback',
      background: 'Chat background',
      'cloud-themes': 'Cloud themes',
      folders: 'Folders',
      translate: 'Translation',
      privacy: 'Privacy',
      'hidden-senders': 'Hidden senders',
      notify: 'Notifications',
      'notify-telegram': 'Telegram notifications',
      sounds: 'Sounds',
      media: 'Media',
      scale: 'Interface scale',
      proxy: 'Proxy',
      storage: 'Storage',
      'archive-device': 'Archive device',
    },
    required: [],
  },
};

const array = (value) => (Array.isArray(value) ? value : []);

export const normalizeLayout = (input) =>
  Object.fromEntries(
    Object.entries(layoutGroups).map(([id, { blocks, required }]) => {
      const known = Object.keys(blocks);
      const values = input?.[id];
      const order = [...new Set([...array(values?.order), ...known])].filter(
        (name) => known.includes(name)
      );
      const hidden = known.filter(
        (name) =>
          !required.includes(name) && array(values?.hidden).includes(name)
      );
      return [id, { order, hidden }];
    })
  );

// Preserve the positions of unrelated children, including alert regions,
// modal hosts and feature-dependent controls outside the catalogue.
export const arrangeBlocks = (group, items, identify = (item) => item?.key) => {
  const managed = (item) => group.order.includes(identify(item));
  const ordered = items
    .filter(managed)
    .sort(
      (a, b) =>
        group.order.indexOf(identify(a)) - group.order.indexOf(identify(b))
    );
  let index = 0;
  return items
    .map((item) => (managed(item) ? ordered[index++] : item))
    .filter((item) => !group.hidden.includes(identify(item)));
};

export const moveBlock = (group, name, target) => {
  const order = [...group.order];
  if (!order.includes(name) || target < 0 || target >= order.length) {
    return group;
  }
  order.splice(order.indexOf(name), 1);
  order.splice(target, 0, name);
  return { ...group, order };
};

const listeners = new Set();
let layout;
export const readLayout = () => {
  if (!layout) {
    try {
      layout = normalizeLayout(
        JSON.parse(getLocalStorage()?.getItem(key) ?? '{}')
      );
    } catch {
      layout = normalizeLayout();
    }
  }
  return layout;
};

export const subscribeLayout = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const setLayout = (input) => {
  layout = normalizeLayout(input);
  listeners.forEach((listener) => listener());
  try {
    const storage = getLocalStorage();
    storage?.setItem(key, JSON.stringify(layout));
    return Boolean(storage);
  } catch {
    return false;
  }
};
