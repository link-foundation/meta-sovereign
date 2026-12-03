import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';

const sourcePath = 'js/src/jobs/read-search.js';
const source = new URL(`../../${sourcePath}`, import.meta.url);
const original = await readFile(source);
const [screenshots, parent, scenario] = process.argv.slice(2);
try {
  if (parent) {
    await writeFile(
      source,
      execFileSync('git', ['show', `${parent}:${sourcePath}`], {
        cwd: new URL('../../', import.meta.url),
      })
    );
  }
  const { questionBrowserProbe } = await import('./question-browser-probe.mjs');
  const verify =
    scenario === 'blank'
      ? (await import('../../js/tests/helpers/e2e-vacancy-blank-search.mjs'))
          .verifyBlankVacancySearch
      : (await import('../../js/tests/helpers/e2e-vacancies.mjs'))
          .verifyVacancies;
  await questionBrowserProbe({ screenshots }, verify);
} finally {
  if (parent) {
    await writeFile(source, original);
  }
}
