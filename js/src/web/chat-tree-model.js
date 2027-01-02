// A chat has one position even when multiple folders tag it. Keep the first
// visible tag as the path and leave every other tag on the real chat row.
export const chatBranches = (chat, tags, day) => {
  const path = [
    ['provider', chat.source],
    ['filter', chat.kind ?? 'private'],
  ];
  const title = tags?.get(chat.key)?.[0]?.title;
  for (const segment of title?.split('/') ?? []) {
    if (segment.trim()) {
      path.push(['folder', segment.trim()]);
    }
  }
  if (day) {
    path.push(['group', day]);
  }
  return path;
};

// Group in first-appearance order. Only visit expanded subtrees while
// flattening, with an explicit stack instead of recursive React components.
export const treeEntries = (chats, pathOf, collapsed) => {
  const root = { children: new Map(), rows: [] };
  for (const chat of chats) {
    let node = root;
    const path = [];
    for (const [type, value] of pathOf(chat)) {
      const id = JSON.stringify([type, value]);
      path.push(id);
      if (!node.children.has(id)) {
        node.children.set(id, {
          key: `branch:${JSON.stringify(path)}`,
          type,
          value,
          count: 0,
          children: new Map(),
          rows: [],
        });
      }
      node = node.children.get(id);
      node.count++;
    }
    node.rows.push(chat);
  }
  const entries = [];
  const stack = [{ node: root, depth: -1, parent: null }];
  while (stack.length) {
    const { node, depth, parent } = stack.pop();
    const index = node === root ? null : entries.length;
    if (node !== root) {
      const { key, type, value, count } = node;
      const expanded = !collapsed.has(key);
      const branch = { type, value, count, expanded };
      entries.push({ key, depth, parent, branch });
      if (!expanded) {
        continue;
      }
    }
    for (const chat of node.rows) {
      entries.push({ key: chat.key, chat, depth: depth + 1, parent: index });
    }
    for (const child of [...node.children.values()].reverse()) {
      stack.push({ node: child, parent: index, depth: depth + 1 });
    }
  }
  return entries;
};

export const treeNavigation = (entry, index, key) => {
  if (entry?.parent === undefined) {
    return null;
  }
  if (key === 'ArrowLeft') {
    return entry.branch?.expanded ? { toggle: true } : { next: entry.parent };
  }
  if (key === 'ArrowRight' && entry.branch) {
    return entry.branch.expanded ? { next: index + 1 } : { toggle: true };
  }
  return null;
};
