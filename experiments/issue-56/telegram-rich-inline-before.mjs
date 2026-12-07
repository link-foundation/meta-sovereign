import { execFileSync } from 'node:child_process';
import { registerHooks } from 'node:module';

const parent = 'd4b04abc4a4455d1f3ced48fa0d08c96d0e1616b';
const root = new URL('../../', import.meta.url);
const sources = new Map(
  [
    'js/src/sources/telegram-instant-view-shape.js',
    'js/src/sources/telegram-rich-targets.js',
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
