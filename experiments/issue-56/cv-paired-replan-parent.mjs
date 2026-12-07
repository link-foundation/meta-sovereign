import { execFileSync } from 'node:child_process';
import { registerHooks } from 'node:module';

const parent = '386ed12799d2c96e9d41b31e68783038bb69ddcb';
const paths = [
  'js/src/jobs/cv-technology-service.js',
  'js/src/jobs/resume-export-control.js',
  'js/src/jobs/service.js',
  'js/src/jobs/technology-service.js',
];
const sources = new Map(
  paths.map((path) => [
    new URL(`../../${path}`, import.meta.url).href,
    execFileSync('git', ['show', `${parent}:${path}`]),
  ])
);
registerHooks({
  load(url, context, next) {
    const source = sources.get(url);
    return source
      ? { format: 'module', source, shortCircuit: true }
      : next(url, context);
  },
});
