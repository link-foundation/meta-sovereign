import { execFileSync } from 'node:child_process';
import { registerHooks } from 'node:module';

const parent = 'a13e5916903a2bbefe089f1112bb307ae5aaa7b0';
const root = new URL('../../', import.meta.url);
const sources = new Map(
  [
    'js/src/sources/telegram-desktop-rich.js',
    'js/src/sources/telegram-instant-view-shape.js',
    'js/src/sources/telegram-rich-targets.js',
    'js/src/web/chat-instant-view-render.js',
  ].map((path) => [
    new URL(path, root).href,
    execFileSync('git', ['show', `${parent}:${path}`], {
      cwd: root,
      encoding: 'utf8',
    }),
  ])
);

registerHooks({
  load(url, context, next) {
    const source = sources.get(url);
    return source === undefined
      ? next(url, context)
      : { format: 'module', source, shortCircuit: true };
  },
});
