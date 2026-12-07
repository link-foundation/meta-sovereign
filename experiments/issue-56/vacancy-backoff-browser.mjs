import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { unlink, writeFile } from 'node:fs/promises';
import { questionBrowserProbe } from './question-browser-probe.mjs';
import { verifyVacancySearchBackoff } from '../../js/tests/helpers/e2e-vacancy-search-backoff.mjs';

const [screenshots, mode] = process.argv.slice(2);
const parent = '7752070c1bdb904a3301848baebf134da05dd8a4';
const source = 'js/src/jobs/read-search.js';
const repo = new URL('../../', import.meta.url);

if (mode !== 'parent') {
  await questionBrowserProbe({ screenshots }, verifyVacancySearchBackoff);
} else {
  const module = new URL(
    `js/src/jobs/.issue-56-reader-${randomUUID()}.mjs`,
    repo
  );
  const contents = execFileSync('git', ['show', `${parent}:${source}`], {
    cwd: repo,
  });
  await writeFile(module, contents, { flag: 'wx' });
  try {
    const { createVacancySearchReader: parentReader } = await import(
      module.href
    );
    await questionBrowserProbe(
      { screenshots, parentReader },
      verifyVacancySearchBackoff
    );
  } finally {
    await unlink(module);
  }
}
