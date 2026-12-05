import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { hhDiscoveryDocument } from './helpers/hh-discovery-document.mjs';
import { readResumeListDocument } from '../src/jobs/read-resumes.js';
import { readVacancySearchDocument } from '../src/jobs/read-search.js';
import { readAssignmentVacancyDocument } from '../src/assignments/vacancy-reader.js';

for (const reader of [
  readResumeListDocument,
  readVacancySearchDocument,
  readAssignmentVacancyDocument,
]) {
  for (const marker of [
    'input[data-qa="account-captcha-input"]',
    'input[name="captchaText"]',
    '.smart-captcha',
    '[data-qa="captcha"]',
  ]) {
    for (const visible of [true, false]) {
      test(`${reader.name}, ${marker}, visible ${visible}: verification precedes discovery payload`, () => {
        const { result, queries } = hhDiscoveryDocument(
          reader,
          marker,
          visible
        );
        assert.equal(result.challenge, visible);
        if (visible) {
          assert.deepEqual(queries, []);
          assert.equal(result.title ?? '', '');
          assert.equal(result.description ?? '', '');
          assert.equal(result.entries?.length ?? 0, 0);
          assert.equal(result.cards?.length ?? 0, 0);
          assert.notEqual(result.observed, true);
          assert.notEqual(result.empty, true);
          assert.equal(result.next ?? null, null);
        } else {
          assert(queries.length > 0);
        }
      });
    }
  }
}

test('only the same still-blank vacancy search document can reload itself', () => {
  const url = 'https://hh.ru/search/vacancy?resume=selected&page=2';
  const documentId = 123;
  for (const [scenario, changes, expected] of [
    ['same blank page', {}, true],
    [
      'owner changed the filters',
      { href: url.replace('selected', 'other') },
      false,
    ],
    ['owner opened a new document', { timeOrigin: 124 }, false],
    ['owner can edit a field', { marker: 'input, textarea, select' }, false],
    ['empty result appeared', { marker: 'vacancy-serp__no-results' }, false],
    ['verification appeared', { marker: 'input[name="captcha"]' }, false],
    [
      'page content appeared',
      {
        body: 'The vacancy search now contains visible content that the owner can inspect.',
      },
      false,
    ],
  ]) {
    let reloads = 0;
    const result = vm.runInNewContext(
      `(${readVacancySearchDocument})(reload)`,
      {
        document: {
          body: { innerText: changes.body ?? '' },
          querySelectorAll: (selector) =>
            changes.marker && selector.includes(changes.marker)
              ? [{ getClientRects: () => [1] }]
              : [],
        },
        location: {
          href: changes.href ?? url,
          reload: () => reloads++,
        },
        performance: { timeOrigin: changes.timeOrigin ?? documentId },
        reload: { url, document: documentId },
        URL,
      }
    );
    assert.equal(Boolean(result.reloaded), expected, scenario);
    assert.equal(reloads, Number(expected), scenario);
  }
});
