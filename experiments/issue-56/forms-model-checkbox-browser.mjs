import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdir } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { makeBrowserCommander } from 'browser-commander';
import { createMemoryStore } from '../../js/src/storage/universal.js';
import {
  TUTORIAL_STORAGE_KEY,
  TUTORIAL_VERSION,
} from '../../js/src/web/tutorial.js';
import { seedModelAnswers } from './forms-model-fixture.mjs';

const name = 'forms-model-checkbox-labels';
const before = process.argv.includes('--before');
const mcp = process.argv.includes('--mcp');
const labels = ['Type`Script`', 'TypeScript', 'Linux'];
const captures = `docs/screenshots/issue-56-${name}`;
const expected = before ? [false, true, true] : [true, false, true];
const checkedState = (page) =>
  page
    .locator('input[type="checkbox"]')
    .evaluateAll((nodes) => nodes.map((node) => node.checked));
if (before) {
  const paths = [
    'js/src/automation/answer-model-drafts.js',
    'js/src/forms/model-drafts.js',
    'js/src/forms/proposals.js',
  ];
  const sources = new Map(
    paths.map((path) => [
      new URL(`../../${path}`, import.meta.url).href,
      execFileSync('git', ['show', `49b61565:${path}`], { encoding: 'utf8' }),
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
}
const { browserOf, openChatApp } =
  await import('../../js/tests/helpers/e2e-chat.mjs');
const { applyCurrent, closeFormReview, decoded, planCurrent, responseFor } =
  await import('../../js/tests/helpers/e2e-form-review.mjs');
await browserOf(name);
const store = createMemoryStore();
const { profile } = await seedModelAnswers(store);
let submissions = 0;
const source = createServer((request, response) => {
  if (request.method === 'POST') {
    submissions++;
    response.writeHead(204).end();
    return;
  }
  if (request.url === '/favicon.ico') {
    response.writeHead(204).end();
    return;
  }
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  response.end(`<!doctype html><meta charset="utf-8"><title>Tooling survey</title>
    <form method="post"><fieldset><legend>Which tools have you used?</legend>
    ${labels.map((label, index) => `<label><input id="tool-${index}" name="tools" type="checkbox">${label}</label>`).join('')}
    </fieldset><button type="submit">Submit survey</button></form>`);
});
source.listen(0, '127.0.0.1');
await once(source, 'listening');
const sourceUrl = `http://127.0.0.1:${source.address().port}/survey`;
let owner;
let modelCalls = 0;
let closed = false;
let lastChecked;
let app;
try {
  app = await openChatApp(name, {
    store,
    serverOptions: {
      answerModel: {
        draft: async ({ prompt }) => {
          modelCalls++;
          const requests = JSON.parse(prompt).questions;
          assert.equal(requests.length, 1);
          assert.deepEqual(requests[0].options, labels);
          return {
            drafts: [
              {
                id: requests[0].id,
                text: `${labels[0]}\n${labels[2]}`,
                missing: [],
                evidence: ['cv:model-fixture'],
              },
            ],
          };
        },
        stop: async () => {},
      },
      forms: {
        availability: async () => ({
          available: true,
          missing: [],
          reason: null,
        }),
        openSession: async () => {
          const context = await app.page.context().browser().newContext();
          owner = await context.newPage();
          const commander = makeBrowserCommander({
            page: owner,
            enableNetworkTracking: false,
            enableNavigationManager: false,
            enableDialogManager: false,
          });
          return {
            page: owner,
            commander,
            policy: { headless: true },
            async close() {
              lastChecked = await checkedState(owner);
              await commander.destroy();
              await context.close();
              closed = true;
            },
          };
        },
      },
    },
  });
} catch (error) {
  source.close();
  throw error;
}

await app.finish(async () => {
  try {
    const { page, base, until } = app;
    if (mcp) {
      console.log(JSON.stringify({ base, sourceUrl, profile: profile.id }));
      await until(() => closed, 'MCP finishes checkbox review', 120000);
      assert.deepEqual(lastChecked, expected);
      assert.equal(modelCalls, 1);
      assert.equal(submissions, 0);
      console.log(
        JSON.stringify({
          before,
          checked: lastChecked,
          modelCalls,
          submissions,
          closed,
        })
      );
      return;
    }
    await page.addInitScript(
      ({ key, version }) =>
        globalThis.localStorage.setItem(
          key,
          JSON.stringify({ off: true, v: version })
        ),
      { key: TUTORIAL_STORAGE_KEY, version: TUTORIAL_VERSION }
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${base}/#/forms`);
    await page.locator('[data-form-url]').fill(sourceUrl);
    await page.locator('[data-form-slot]').fill('application-2');
    let response = responseFor(page, 'open');
    await page.locator('[data-action="open-form-review"]').click();
    assert.ok((await decoded(await response)).ok);
    response = responseFor(page, 'read');
    await page.locator('[data-review-action="read"]').click();
    assert.ok((await decoded(await response)).ok);
    await page.locator('[data-form-profile]').selectOption(profile.id);
    await page.locator('[data-model-draft-opt-in]').check();
    const plan = await planCurrent(page);
    const fields = labels.map((label) =>
      plan.fields.find((field) => field.label === label)
    );
    assert.deepEqual(
      fields.map(({ answer }) => answer.proposal?.checked),
      expected
    );
    assert.deepEqual(await owner.locator('input:checked').count(), 0);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= globalThis.innerWidth
      )
    );
    if (process.env.FORMS_MODEL_CHECKBOX_SCREENSHOTS === '1') {
      await mkdir(captures, { recursive: true });
      await page
        .locator(`[data-form-field="${fields[0].id}"]`)
        .evaluate((node) => {
          node.scrollIntoView({ block: 'start' });
          globalThis.scrollBy(0, -72);
        });
      await page.screenshot({
        path: `${captures}/${before ? 'before' : 'after'}-phone.png`,
      });
    }
    for (const [index, field] of fields.entries()) {
      if (expected[index]) {
        await page.locator(`[data-form-select="${field.id}"]`).check();
      }
    }
    const result = await applyCurrent(page);
    assert.equal(result.state, 'applied');
    assert.equal(result.receipts.length, 2);
    assert.ok(result.receipts.every(({ status }) => status === 'applied'));
    const checked = await checkedState(owner);
    assert.deepEqual(checked, expected);
    await closeFormReview(page, until, 'checkbox browser closes');
    assert.equal(modelCalls, 1);
    assert.equal(submissions, 0);
    assert.equal(closed, true);
    console.log(
      JSON.stringify({ before, checked, modelCalls, submissions, closed })
    );
  } finally {
    source.close();
  }
});
