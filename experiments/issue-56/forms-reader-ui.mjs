// Isolated MCP fixture: synthetic forms, owned review/inspection browsers, no account or scheduler.
import { formPayVacancyReader, seedFormPay } from './forms-pay-fixture.mjs';
import { importAssignmentChat } from './assignment-chat-vacancy-fixture.mjs';
import { savedBaselineRule } from './salary-saved-baseline-fixture.mjs';
import { saveAnswerRule } from '../../js/src/automation/question-store.js';
import { assignmentPublisherFixture } from './assignment-publisher-fixture.mjs';
import { vacancySnapshot } from './assignment-vacancy-fixture.mjs';
import {
  assignmentSourceBrowserFixture,
  withAssignmentSourceModel,
} from './assignment-source-fixture.mjs';
import {
  seedAssignmentAnswers,
  verifyAssignmentFixture,
} from './forms-assignment-fixture.mjs';
import { seedMatchingAnswers } from './question-matching-fixture.mjs';
import { automaticControlValues } from './forms-automatic-fixture.mjs';
import { seedFormAnswers } from './forms-plan-fixture.mjs';
import { seedLinkAnswers } from './forms-links-fixture.mjs';
import { seedFormPlace } from './forms-timezone-fixture.mjs';
import { seedSubjectAnswers } from './forms-subject-fixture.mjs';
import { chromium } from 'playwright';
import { makeBrowserCommander } from 'browser-commander';
import { startServer } from '../../js/src/server/index.js';
import { createMemoryStore } from '../../js/src/storage/universal.js';
import {
  startFormsFixture,
  driftFormDocumentClock,
} from './forms-reader-fixture.mjs';
import { controlFormMonitorFixture } from './forms-monitor-control.mjs';
import { saveConfiguredResume } from '../../js/src/forms/configured-resume.js';
import { syntheticResumePdf } from './forms-resume-fixture.mjs';
import {
  seedModelAnswers,
  modelRunnerFixture,
} from './forms-model-fixture.mjs';

const captureAutomaticFrames = async (page, read) => {
  if (new URL(page.url()).pathname === '/salary-options') {
    read.salaryOptions = await page.evaluate(() => ({
      savedBaseline:
        document.querySelector('[name="savedBaseline"]:checked')?.value ?? null,
      both: document.querySelector('[name="both"]').value,
      ambiguous: document.querySelector('[name="ambiguous"]').value,
      inclusive: document.querySelector('[name="inclusive"]').value,
      qualifiedBound: document.querySelector('[name="qualifiedBound"]').value,
      qualifiedInterval: document.querySelector('[name="qualifiedInterval"]')
        .value,
      localizedCeiling: document.querySelector('[name="localizedCeiling"]')
        .value,
      suffixedCeiling: document.querySelector('[name="suffixedCeiling"]').value,
      suffixedInterval: document.querySelector('[name="suffixedInterval"]')
        .value,
      pairedBounds: document.querySelector('[name="pairedBounds"]').value,
      incompleteBounds: document.querySelector('[name="incompleteBounds"]')
        .value,
      taxBasis: document.querySelector('[name="taxBasis"]').value,
      negative: document.querySelector('[name="negative"]').value,
      nearest:
        document.querySelector('[name="nearest"]:checked')?.value ?? null,
      owner: document.querySelector('[name="owner"]').value,
    }));
    if (process.env.SALARY_RANGE_SCREENSHOT) {
      await page.screenshot({
        path: process.env.SALARY_RANGE_SCREENSHOT,
        fullPage: true,
      });
    }
    if (process.env.SALARY_BOUNDS_SCREENSHOT) {
      await page
        .locator('fieldset', { has: page.locator('[name="pairedBounds"]') })
        .screenshot({ path: process.env.SALARY_BOUNDS_SCREENSHOT });
    }
  }
  if (new URL(page.url()).pathname === '/assignment') {
    read.assignment = await page.evaluate(() => ({
      values: Object.fromEntries(
        [...document.querySelectorAll('input:not([type="file"])')].map(
          (node) => [node.name, node.value]
        )
      ),
      uploads: document.querySelector('[name="resume"]').files.length,
      submissions: globalThis.submissions,
    }));
  }
  if (new URL(page.url()).pathname === '/automatic') {
    read.automaticFrames = await Promise.all(
      page.frames().map((frame) => frame.evaluate(automaticControlValues))
    );
  }
  if (new URL(page.url()).pathname === '/captcha') {
    read.captcha = await page.evaluate(() => ({
      challengeReads: globalThis.challengeReads,
      ownerReleases: globalThis.ownerReleases,
      email: document.querySelector('[name="email"]')?.value,
    }));
  }
};

const fixture = await startFormsFixture();
const store = createMemoryStore();
const vacancyPayMode = process.env.FORMS_VACANCY_PAY_MCP === '1';
const vacancyPayLink = new URL('/vacancy-pay-chat-link', fixture.url).href;
const publication =
  process.env.ASSIGNMENT_PUBLICATION_MCP === '1'
    ? await assignmentPublisherFixture()
    : null;
if (publication) {
  publication.modelRunner = withAssignmentSourceModel(publication.modelRunner);
  const writeIssue = publication.github.writeIssue;
  let loseResponse = true;
  publication.github.writeIssue = async (...args) => {
    const result = await writeIssue(...args);
    if (loseResponse) {
      loseResponse = false;
      throw new Error('Synthetic lost issue response');
    }
    return result;
  };
}
await seedFormAnswers(store);
if (process.env.FORMS_ASSIGNMENT_MCP === '1' || publication) {
  await seedAssignmentAnswers(store);
}
if (process.env.FORMS_MATCHING_MCP === '1') {
  await seedMatchingAnswers(store);
}
if (process.env.FORMS_PAY_MCP === '1' || vacancyPayMode) {
  await seedFormPay(store);
}
if (vacancyPayMode) {
  await importAssignmentChat(store, vacancyPayLink);
}
if (process.env.FORMS_SALARY_BASELINE_MCP === '1') {
  await saveAnswerRule(store, savedBaselineRule());
}
if (process.env.FORMS_SUBJECTS_MCP === '1') {
  await seedSubjectAnswers(store);
}
if (process.env.FORMS_LINKS_MCP === '1') {
  await seedLinkAnswers(store);
}
if (process.env.FORMS_TIMEZONE_MCP === '1') {
  await seedFormPlace(store);
}
const modelCalls = [];
const modelMode = process.env.FORMS_MODEL_MCP === '1';
if (modelMode) {
  await seedModelAnswers(store);
}
if (
  process.env.FORMS_RESUME_MCP === '1' ||
  process.env.FORMS_AUTOMATIC_MCP === '1'
) {
  await saveConfiguredResume(store, {
    file: {
      name: 'synthetic-resume.pdf',
      data: syntheticResumePdf().toString('base64'),
    },
  });
}
const browsers = new Set();
const reads = [];
const sourceReads = [];
const vacancyReads = [];
let server;
try {
  server = await startServer({
    store,
    port: 0,
    localUi: true,
    telegramAccount: false,
    enableSync: false,
    enableHandlers: false,
    automations: { scheduler: false },
    ...(modelMode || publication
      ? {
          answerModel: {
            draft: publication?.modelRunner ?? modelRunnerFixture(modelCalls),
            stop: async () => {},
          },
        }
      : {}),
    forms: {
      readAssignmentSource: assignmentSourceBrowserFixture({
        store,
        browser: () => [...browsers][0],
        records: sourceReads,
      }),
      ...(vacancyPayMode && {
        readAssignmentVacancy: formPayVacancyReader({
          store,
          browser: () => [...browsers][0],
          reads: vacancyReads,
        }),
      }),
      ...(publication
        ? {
            assignmentGithub: publication.github,
            readAssignmentVacancy: async (url) => {
              vacancyReads.push(url);
              return vacancySnapshot;
            },
          }
        : {}),
      verifyAssignmentRepository: verifyAssignmentFixture,
      review: {
        learning: {
          stableMs: process.env.FORMS_LEARNING_MCP === '1' ? 800 : 60000,
        },
      },
      availability: async () => ({
        available: true,
        missing: [],
        reason: null,
      }),
      openSession: async (options) => {
        const browser = await chromium.launch({
          headless: true,
          ...(process.env.E2E_EXECUTABLE_PATH
            ? { executablePath: process.env.E2E_EXECUTABLE_PATH }
            : {}),
        });
        browsers.add(browser);
        const page = await browser.newPage();
        if (process.env.FORMS_DOCUMENT_CLOCK_DRIFT === '1') {
          await page.addInitScript(driftFormDocumentClock);
        }
        const commander = makeBrowserCommander({
          page,
          enableNetworkTracking: false,
          enableNavigationManager: false,
          enableDialogManager: false,
        });
        const read = { slot: options.slot, closed: false, events: [] };
        reads.push(read);
        return {
          page,
          commander,
          policy: { headless: true },
          async close() {
            await captureAutomaticFrames(page, read);
            if (new URL(page.url()).pathname === '/upload') {
              read.uploadFrames = [];
              for (const frame of page.frames()) {
                read.uploadFrames.push(
                  await frame.evaluate(async () => {
                    const fields = {};
                    for (const node of globalThis.document.querySelectorAll(
                      'input[id]'
                    )) {
                      fields[node.id] =
                        node.type === 'file'
                          ? await Promise.all(
                              Array.from(node.files).map(async (file) => ({
                                name: file.name,
                                size: file.size,
                                type: file.type,
                                sha256: Array.from(
                                  new Uint8Array(
                                    await globalThis.crypto.subtle.digest(
                                      'SHA-256',
                                      await file.arrayBuffer()
                                    )
                                  ),
                                  (byte) => byte.toString(16).padStart(2, '0')
                                ).join(''),
                              }))
                            )
                          : node.value;
                    }
                    return fields;
                  })
                );
              }
            }
            if (
              ['/custom', '/choices'].includes(new URL(page.url()).pathname)
            ) {
              read.customFrames = [];
              for (const frame of page.frames()) {
                read.customFrames.push(
                  await frame.evaluate(() =>
                    Object.fromEntries(
                      Array.from(
                        globalThis.document.querySelectorAll('[id][role]')
                      ).map((node) => [
                        node.id,
                        {
                          role: node.getAttribute('role'),
                          checked: node.getAttribute('aria-checked'),
                          value: node.value ?? node.textContent.trim(),
                          selected: Array.from(
                            node.querySelectorAll(
                              '[role="option"][aria-selected="true"]'
                            )
                          ).map((option) => option.getAttribute('data-value')),
                        },
                      ])
                    )
                  )
                );
              }
            }
            if (new URL(page.url()).pathname === '/radio') {
              read.radioFrames = [];
              for (const frame of page.frames()) {
                read.radioFrames.push(
                  await frame.evaluate(() =>
                    Array.from(
                      globalThis.document.querySelectorAll(
                        'input[type="radio"]'
                      )
                    ).map((node) => ({
                      id: node.id,
                      name: node.name,
                      form: node.form?.id ?? '',
                      checked: node.checked,
                    }))
                  )
                );
              }
            }
            if (
              [
                '/prefill',
                '/model',
                '/links',
                '/timezone',
                '/subjects',
                '/pay',
                '/vacancy-pay',
                '/matching',
                '/automatic',
              ].includes(new URL(page.url()).pathname)
            ) {
              read.values = await page.evaluate(() =>
                Object.fromEntries(
                  Array.from(
                    globalThis.document.querySelectorAll(
                      'input,select,textarea'
                    )
                  ).map((node) => [
                    node.name,
                    node.type === 'checkbox' ? node.checked : node.value,
                  ])
                )
              );
            }
            for (const frame of page.frames()) {
              read.events.push(
                ...(await frame.evaluate(() => globalThis.events ?? []))
              );
            }
            await commander.destroy();
            await browser.close();
            browsers.delete(browser);
            read.closed = true;
          },
        };
      },
    },
    log: null,
  });
  console.log(
    JSON.stringify({
      app: `http://127.0.0.1:${server.port}/#/forms`,
      form: vacancyPayMode
        ? vacancyPayLink
        : process.env.FORMS_ASSIGNMENT_MCP === '1' || publication
          ? fixture.url.replace('/application', '/assignment')
          : process.env.FORMS_CAPTCHA_MCP === '1'
            ? fixture.url.replace('/application', '/captcha')
            : process.env.FORMS_AUTOMATIC_MCP === '1'
              ? fixture.url.replace('/application', '/automatic')
              : process.env.FORMS_MATCHING_MCP === '1'
                ? fixture.url.replace('/application', '/matching')
                : process.env.FORMS_PAY_MCP === '1'
                  ? fixture.url.replace('/application', '/pay')
                  : process.env.FORMS_SUBJECTS_MCP === '1'
                    ? fixture.url.replace('/application', '/subjects')
                    : process.env.FORMS_TIMEZONE_MCP === '1'
                      ? fixture.url.replace('/application', '/timezone')
                      : process.env.FORMS_LINKS_MCP === '1'
                        ? fixture.url.replace('/application', '/links')
                        : modelMode
                          ? fixture.url.replace('/application', '/model')
                          : process.env.FORMS_RESUME_MCP === '1'
                            ? fixture.url.replace('/application', '/upload')
                            : process.env.FORMS_LEARNING_MCP === '1'
                              ? fixture.url.replace('/application', '/learning')
                              : process.env.FORMS_MONITOR_MCP === '1'
                                ? fixture.url.replace(
                                    '/application',
                                    '/monitor'
                                  )
                                : fixture.url,
    })
  );
  if (
    process.env.FORMS_CAPTCHA_MCP === '1' ||
    process.env.FORMS_MONITOR_MCP === '1' ||
    process.env.FORMS_LEARNING_MCP === '1'
  ) {
    await controlFormMonitorFixture({
      browsers,
      store,
      fixture,
      learning: process.env.FORMS_LEARNING_MCP === '1',
      captcha: process.env.FORMS_CAPTCHA_MCP === '1',
    });
  } else {
    await new Promise((resolve) => {
      process.stdin.once('data', resolve);
      process.once('SIGINT', resolve);
      process.once('SIGTERM', resolve);
    });
  }
} finally {
  await server?.close();
  await publication?.publisher.stop();
  for (const browser of browsers) {
    await browser.close();
  }
  await fixture.close();
  console.log(
    JSON.stringify({
      reads,
      sourceReads,
      ...(vacancyPayMode ? { vacancyReads } : {}),
      ...(modelMode ? { modelCalls: modelCalls.length } : {}),
      ...(publication
        ? {
            publication: {
              calls: publication.state.calls,
              vacancyReads,
              modelCalls: publication.state.modelCalls.length,
              repositories: publication.state.repository ? 1 : 0,
              issues: publication.state.issues.length,
              pipeline: publication.state.pipeline,
            },
          }
        : {}),
      submissions: fixture.submits,
      requests: fixture.requests,
    })
  );
  process.stdin.pause();
}
