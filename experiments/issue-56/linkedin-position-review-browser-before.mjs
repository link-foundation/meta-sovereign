import { execFileSync } from 'node:child_process';
import { registerHooks } from 'node:module';

const helper = 'js/tests/helpers/e2e-cv-linkedin-experience.mjs';
registerHooks({
  load(url, context, next) {
    if (!url.endsWith(`/${helper}`)) {
      return next(url, context);
    }
    const source = execFileSync('git', ['show', `7266ff32:${helper}`]);
    return { shortCircuit: true, format: 'module', source };
  },
});
