import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { VirtualChats } from '../src/web/chat-list-window.js';
import assert from 'node:assert/strict';
import {
  chatBranches,
  treeEntries,
  treeNavigation,
} from '../src/web/chat-tree-model.js';

const chats = [
  { key: 'mail:1', source: 'mail', kind: 'private', pinned: 1 },
  { key: 'telegram:1', source: 'telegram', kind: 'group' },
  { key: 'mail:2', source: 'mail', kind: 'private' },
];

test('provider branches preserve real chat references and pinned order', () => {
  const entries = treeEntries(chats, chatBranches, new Set());
  const rows = entries.filter((entry) => entry.chat);
  assert.equal(rows[0].chat, chats[0]);
  assert.equal(rows[1].chat, chats[2]);
  assert.equal(rows[2].chat, chats[1]);
  assert.equal(entries[0].branch.count, 2);
  assert.equal(entries[1].branch.value, 'private');
  assert.equal(entries[4].branch.value, 'telegram');
  assert.equal(entries[5].branch.value, 'group');
});

test('collapse removes only descendants, left and right traverse visible rows', () => {
  const entries = treeEntries(chats, chatBranches, new Set());
  assert.deepEqual(treeNavigation(entries[0], 0, 'ArrowRight'), { next: 1 });
  assert.deepEqual(treeNavigation(entries[3], 3, 'ArrowLeft'), { next: 1 });
  assert.deepEqual(treeNavigation(entries[1], 1, 'ArrowLeft'), {
    toggle: true,
  });
  const folded = treeEntries(chats, chatBranches, new Set([entries[1].key]));
  assert.equal(folded[1].branch.expanded, false);
  assert.deepEqual(treeNavigation(folded[1], 1, 'ArrowRight'), {
    toggle: true,
  });
  assert.deepEqual(treeNavigation(folded[1], 1, 'ArrowLeft'), { next: 0 });
  assert.equal(folded[4].chat, chats[1]);
  assert.equal(folded[4].parent, 3);
});

test('nested tags project one chat once and preserve date groups', () => {
  const tags = new Map([
    ['mail:1', [{ title: ' Work / A // B / C / D ' }, { title: 'Other' }]],
  ]);
  const path = (chat) => chatBranches(chat, tags, 'today');
  const entries = treeEntries([chats[0]], path, new Set());
  assert.deepEqual(
    entries.slice(0, -1).map((entry) => entry.branch.value),
    ['mail', 'private', 'Work', 'A', 'B', 'C', 'D', 'today']
  );
  assert.equal(entries.at(-1).depth, 8);
  assert.equal(entries.at(-1).chat, chats[0]);
  assert.deepEqual(treeEntries([], path, new Set()), []);
});

test('the same virtual rows serve the flat default and the alternate tree', () => {
  const render = (tree) =>
    renderToStaticMarkup(
      React.createElement(VirtualChats, {
        tree,
        chats,
        root: { current: null },
        item: (chat) =>
          React.createElement('button', { 'data-chat': chat.key }),
        t: (key) => key,
      })
    );
  const flat = render(false);
  const tree = render(true);
  assert.doesNotMatch(flat, /data-chat-branch/);
  assert.match(tree, /data-chat-branch="provider" aria-expanded="true"/);
  assert.match(tree, /chat.filter.group/);
  for (const chat of chats) {
    assert.ok(flat.includes(`data-chat="${chat.key}"`));
    assert.ok(tree.includes(`data-chat="${chat.key}"`));
  }
});

test('horizontal arrows leave flat chat rows and removed entries alone', () => {
  assert.equal(treeNavigation({ chat: chats[0] }, 0, 'ArrowLeft'), null);
  assert.equal(treeNavigation(undefined, 0, 'ArrowRight'), null);
});
