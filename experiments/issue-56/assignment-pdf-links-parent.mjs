import { execFileSync } from 'node:child_process';
import { registerHooks } from 'node:module';

const parent = '06349d77';
const root = new URL('../../', import.meta.url);
const reader =
  /\/js\/src\/assignments\/(source-(?:pdf|pdf-worker|attachment)\.js)$/u;

// Replay the prior reader with the same browser and PDF fixture.
registerHooks({
  load(url, context, next) {
    const match = reader.exec(url);
    if (!match) {
      return next(url, context);
    }
    const source = execFileSync(
      'git',
      ['show', `${parent}:js/src/assignments/${match[1]}`],
      { cwd: root, encoding: 'utf8' }
    );
    return { format: 'module', source, shortCircuit: true };
  },
});
