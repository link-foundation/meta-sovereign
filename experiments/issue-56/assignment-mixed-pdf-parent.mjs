import { execFileSync } from 'node:child_process';
import { registerHooks } from 'node:module';

const reader = 'js/src/assignments/source-pdf-worker.js';

registerHooks({
  load(url, context, next) {
    if (!url.endsWith(`/${reader}`)) {
      return next(url, context);
    }
    const source = execFileSync('git', ['show', `a1d3b0f7:${reader}`], {
      cwd: new URL('../../', import.meta.url),
      encoding: 'utf8',
    });
    return { format: 'module', source, shortCircuit: true };
  },
});
