import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  rmSync,
  existsSync,
} from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { parse } from 'yaml';
import { partitionBrowserChecks } from '../scripts/browser-check-shards.mjs';
import { checkMatrices } from '../scripts/ci-platform-matrix.mjs';

const source = (file) =>
  readFileSync(new URL(`../scripts/${file}`, import.meta.url));
const registry = JSON.parse(source('browser-checks.json'));

test('detached form learning has an independent mandatory browser entry', () => {
  assert.equal(registry.filter((name) => name === 'forms-watchers').length, 1);
  assert.ok(registry.includes('forms-reader'));
});

test('configured friend acceptance has an independent mandatory browser entry', () => {
  assert.deepEqual(
    registeredScenarios(registry.filter((name) => name === 'vk-configured')),
    ['verifyVkConfigured']
  );
});

const registeredScenarios = (groups) => {
  const root = new URL('../../', import.meta.url);
  const { scripts } = JSON.parse(readFileSync(new URL('package.json', root)));
  return groups.flatMap((name) => {
    const text = readFileSync(
      new URL(scripts[`test:e2e:${name}`].slice(5), root),
      'utf8'
    );
    const argumentsText = text.match(
      /runBrowserScenarios\([^[]+\[([^\]]+)\]/u
    )?.[1];
    assert.ok(argumentsText, name);
    const checks = argumentsText.match(/verify\w+/gu);
    assert.ok(
      checks.length <= 4,
      `${name} combines ${checks.length} native scenarios`
    );
    return checks;
  });
};

test('CV Save watch and workplace jobs have independent browser budgets', () => {
  assert.deepEqual(registeredScenarios(['cv-save-watch']), [
    'verifyCvSaveWatch',
    'verifyCvWatchWorkplace',
    'verifyCvWatchCreatedWorkplace',
    'verifyCvWatchTransitions',
  ]);
  const workplace = registry.filter((name) => name === 'cv-workplace-job');
  assert.deepEqual(registeredScenarios(workplace), [
    'verifyCvWorkplaceFollowup',
    'verifyCvWorkplaceExperience',
    'verifyHhWorkplaceJob',
  ]);
});

test('HeadHunter limit handling and challenge recovery have independent browser budgets', () => {
  const limits = registry.filter((name) => name === 'job-application-limits');
  const challenges = registry.filter(
    (name) => name === 'job-application-limit-challenges'
  );
  assert.deepEqual(registeredScenarios(limits), [
    'verifyNativeApplicationLimits',
    'verifyNativeApplicationLimitWait',
  ]);
  assert.deepEqual(registeredScenarios(challenges), [
    'verifyNativeHhCaptcha',
    'verifyNativeApplicationLimitChallenge',
  ]);
});

test('VK and desktop scenarios run once within independent browser budgets', () => {
  const groups = [
    'vk-friends',
    'vk-friend-policies',
    'vk-wall-policies',
    'vk-cached-data',
    'desktop-diagnostics',
  ];
  assert.deepEqual(
    registeredScenarios(
      registry.filter((name) => groups.includes(name))
    ).sort(),
    [
      'verifyVkFriends',
      'verifyVkFriendPriority',
      'verifyVkFriendStats',
      'verifyVkDesktopPolicy',
      'verifyVkCancelled',
      'verifyVkGreet',
      'verifyVkReengage',
      'verifyVkWall',
      'verifyVkWallParity',
      'verifyVkBirthday',
      'verifyVkRetention',
      'verifyVkDiscovery',
      'verifyVkCache',
      'verifyVkStickers',
      'verifyVkSendQueue',
      'verifyDiagnostics',
      'verifyDesktopClipboard',
      'verifyRunnerLog',
    ].sort()
  );
  assert.ok(
    registeredScenarios(['vk-cached-data']).includes('verifyVkStickers')
  );
});

test('HeadHunter waiting review shares the native chat choice browser group', () => {
  assert.deepEqual(
    registeredScenarios(
      registry.filter((name) => name === 'question-unread-choices')
    ),
    ['verifyUnreadBotChoices', 'verifyUnreadWaiting']
  );
});

test('vacancy scenario groups each have a separate budget and mandatory coverage', () => {
  const groups = {
    vacancies: [
      'verifyVacancies',
      'verifyVacancyMetadataVariants',
      'verifyVacancySearchUrl',
    ],
    'vacancy-loading': ['verifyVacancyLoading', 'verifyVacancyModern'],
    'vacancy-discovery': [
      'verifyDiscoveryBatchHandoff',
      'verifyFilteredVacancyDiscovery',
      'verifyMemoryVacancyDiscovery',
    ],
    'vacancy-selection': ['verifyVacancySelection'],
    'vacancy-blank-search': [
      'verifyBlankVacancySearch',
      'verifyVacancySearchBackoff',
    ],
    'vacancy-discovery-settings': [
      'verifyLatestResumeDiscovery',
      'verifySalaryLadder',
    ],
    'vacancy-suggestions': ['verifySuggestedApplicationBatch'],
  };
  assert.deepEqual(
    registry.filter((name) => Object.hasOwn(groups, name)),
    Object.keys(groups)
  );
  for (const [group, scenarios] of Object.entries(groups)) {
    assert.deepEqual(
      registeredScenarios([group]).sort(),
      scenarios.toSorted(),
      group
    );
  }
});

test('durable question deferrals retain an independent mandatory native browser scenario', () => {
  assert.deepEqual(
    registeredScenarios(
      registry.filter((name) => name === 'deferred-questions')
    ),
    ['verifyDeferredQuestions']
  );
});

test('technology draft Save verification has mandatory native browser coverage', () => {
  assert.deepEqual(
    registeredScenarios(registry.filter((name) => name === 'cv-technologies')),
    [
      'verifyCvTechnologies',
      'verifyCvPreparationObservation',
      'verifyCvPreparationExisting',
      'verifyCvObserveWorkplace',
    ]
  );
  assert.deepEqual(registeredScenarios(['cv-technology-evidence']), [
    'verifyCvTechnologyEvidence',
  ]);
  assert.deepEqual(
    registeredScenarios(
      registry.filter((name) => name === 'application-bilingual-draft')
    ),
    ['verifyApplicationBilingualDraft']
  );
  assert.deepEqual(
    registeredScenarios(
      registry.filter((name) => name === 'application-bilingual-save-refresh')
    ),
    ['verifyApplicationBilingualSaveRefresh']
  );
});

test('all résumé preparation scenarios run once within separate browser budgets', () => {
  const groups = [
    'cv-translation',
    'cv-linkedin-experience',
    'cv-experience-preparation',
    'cv-about-and-reports',
  ];
  assert.deepEqual(
    registeredScenarios(registry.filter((name) => groups.includes(name))),
    [
      'verifyCvTranslation',
      'verifyCvExperience',
      'verifyCvExperienceDocuments',
      'verifyHhAcquisition',
      'verifyCvLinkedinExperience',
      'verifyCvExperiencePlans',
      'verifyCvExperienceAuto',
      'verifyCvExperienceReview',
      'verifyHhAboutJob',
      'verifyCvLinkedinAbout',
      'verifyCvLinkedinAddAbout',
      'verifyCvFormalReports',
    ]
  );
  assert.deepEqual(registeredScenarios(['cv-linkedin-experience']), [
    'verifyCvLinkedinExperience',
  ]);
});

test('native application scenarios remain registered once in bounded groups', () => {
  const scenarios = registeredScenarios(
    registry.filter((name) => name.startsWith('job-application'))
  );
  assert.deepEqual(
    scenarios.sort(),
    [
      'verifyNativeApplication',
      'verifyNativeApplicationGuards',
      'verifyApplicationPanel',
      'verifyNativeApplicationRecovery',
      'verifyNativeApplicationDraft',
      'verifyNativeApplicationRunModes',
      'verifyNativeApplicationDeferral',
      'verifyNativeApplicationResume',
      'verifyNativeApplicationHolds',
      'verifyNativeApplicationRetries',
      'verifyNativeApplicationSupervised',
      'verifyNativeApplicationPopup',
      'verifyNativeApplicationAttention',
      'verifyApplicationAttentionChime',
      'verifyNativeResumeVisibility',
      'verifyPopupResumeVisibility',
      'verifyNativeVacancySkips',
      'verifyNativeVacancySkipRetries',
      'verifyNativeVacancySkipPreview',
      'verifyNativeVacancyUnavailable',
      'verifyNativeApplicationLanguage',
      'verifyNativeApplicationLimits',
      'verifyNativeApplicationLimitWait',
      'verifyNativeApplicationLimitRestore',
      'verifyNativeHhCaptcha',
      'verifyNativeApplicationLimitChallenge',
      'verifyNativeApplicationPacing',
      'verifyNativeApplicationPacingGuard',
      'verifyNativeApplicationLimitRejection',
      'verifyNativeApplicationConfirmations',
      'verifyNativeLetterAttachment',
      'verifyNativeBatchLetterAttachment',
      'verifyNativeSearchLetterAttachment',
      'verifyNativeApplicationBatch',
      'verifyNativeApplicationChats',
      'verifyNativeApplicationChoiceHold',
      'verifyChangedRejectionPreview',
      'verifyUnreadChoiceReviewControl',
      'verifyNativeApplicationChatSession',
      'verifyNativeApplicationChatWaiting',
      'verifyNativeApplicationFeedback',
      'verifyFullFormOwnerAnswers',
      'verifyPopupOwnerAnswers',
      'verifyTestModeOwnerAnswers',
      'verifyNativeApplicationCollection',
      'verifyNativeVacancyPreview',
      'verifyNativeApplicationResumeComparison',
      'verifyNativeApplicationInsights',
      'verifyNativeApplicationSearchRoute',
      'verifyNativeApplicationDeliveredReturn',
      'verifyNativeApplicationRecruiterLearning',
      'verifyNativeApplicationRecruiterDraft',
      'verifyNativeApplicationRecruiterExact',
      'verifyNativeApplicationRecruiterReuse',
      'verifyNativeFirstRecruiterWait',
      'verifyNativeNextRecruiterWait',
      'verifyNativeApplicationAnswerApproval',
      'verifyNativeApplicationAnswerContext',
      'verifyApplicationSalary',
      'verifyApplicationSalaryBatch',
    ].sort()
  );
});

test('long application workflows have separate registered budgets without nesting preview refusals', () => {
  for (const [group, scenarios] of [
    [
      'job-application-attention',
      ['verifyNativeApplicationAttention', 'verifyApplicationAttentionChime'],
    ],
    ['job-application-feedback', ['verifyNativeApplicationFeedback']],
    [
      'job-application-recruiter-reuse',
      [
        'verifyNativeApplicationRecruiterExact',
        'verifyNativeApplicationRecruiterReuse',
      ],
    ],
    [
      'job-application-rejection',
      [
        'verifyNativeApplicationLimitRejection',
        'verifyNativeFirstRecruiterWait',
      ],
    ],
    [
      'job-application-limit-restore',
      ['verifyNativeApplicationLimitRestore', 'verifyNativeNextRecruiterWait'],
    ],
    [
      'job-application-collection',
      [
        'verifyNativeApplicationCollection',
        'verifyNativeVacancyPreview',
        'verifyNativeApplicationResumeComparison',
        'verifyNativeApplicationInsights',
      ],
    ],
    [
      'job-application-search-route',
      [
        'verifyNativeApplicationSearchRoute',
        'verifyNativeApplicationDeliveredReturn',
      ],
    ],
    [
      'job-application-recruiter-draft',
      [
        'verifyNativeApplicationRecruiterLearning',
        'verifyNativeApplicationRecruiterDraft',
      ],
    ],
    [
      'job-application-visibility',
      [
        'verifyNativeResumeVisibility',
        'verifyPopupResumeVisibility',
        'verifyNativeVacancyUnavailable',
      ],
    ],
    [
      'job-application-vacancy-skips',
      ['verifyNativeVacancySkips', 'verifyNativeVacancySkipRetries'],
    ],
    [
      'job-application-vacancy-skip-preview',
      ['verifyNativeVacancySkipPreview'],
    ],
  ]) {
    assert.ok(registry.includes(group), group);
    assert.deepEqual(registeredScenarios([group]), scenarios, group);
  }
  assert.doesNotMatch(
    readFileSync(
      new URL('./helpers/e2e-vacancy-skips.mjs', import.meta.url),
      'utf8'
    ),
    /verifyNativeVacancySkipPreview/u,
    'Preview refusal coverage has its own mandatory entry and must not run twice'
  );
});

test('application salary and answer scenarios have separate mandatory deadlines', () => {
  assert.ok(!registry.includes('job-application-language'));
  for (const [group, expected] of [
    [
      'job-application-answers',
      [
        'verifyNativeApplicationAnswerApproval',
        'verifyNativeApplicationAnswerContext',
        'verifyNativeApplicationLanguage',
      ],
    ],
    [
      'job-application-salary',
      ['verifyApplicationSalary', 'verifyApplicationSalaryBatch'],
    ],
  ]) {
    assert.ok(registry.includes(group), group);
    assert.deepEqual(registeredScenarios([group]), expected);
  }
});

test('hosted workspaces and Telegram chat controls have mandatory browser checks', () => {
  for (const check of ['cloud-workspace', 'continuation', 'hide-sender']) {
    assert.ok(registry.includes(check), check);
  }
});

test('every registered browser check resolves to an existing direct Node entry', () => {
  const root = new URL('../../', import.meta.url);
  const { scripts } = JSON.parse(readFileSync(new URL('package.json', root)));
  for (const name of registry) {
    const command =
      name === 'browser'
        ? 'node js/tests/e2e-browser-spa.mjs'
        : scripts[`test:e2e:${name}`];
    assert.match(command || '', /^node [\w./-]+\.mjs$/u, name);
    assert.ok(existsSync(new URL(command.slice(5), root)), name);
  }
});

test('both mandatory browser engines run every check once with bounded shards and timeouts', () => {
  const job = parse(
    readFileSync(
      new URL('../../.github/workflows/release.yml', import.meta.url),
      'utf8'
    )
  ).jobs['e2e-browser'];
  const matrix = checkMatrices(false)['browser-matrix'].include;
  const browsers = [...new Set(matrix.map(({ browser }) => browser))];
  assert.deepEqual(browsers, ['chromium', 'webkit']);
  const shards = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const shardLabel = `\${{ matrix.shard }}/${shards.length}`;
  assert.equal(job.strategy['fail-fast'], false);
  assert.equal(job['timeout-minutes'], 35);
  assert.equal(job.env.E2E_SHARD, shardLabel);
  assert.ok(job.name.endsWith(`shard ${shardLabel})`));
  assert.match(
    job.steps.find(({ name }) => name === 'Preserve browser diagnostics').with
      .name,
    /matrix.shard/u
  );
  assert.match(
    source('run-browser-checks.mjs').toString(),
    /timeout: 180_000/u
  );
  for (const browser of browsers) {
    assert.deepEqual(
      matrix.filter((job) => job.browser === browser).map((job) => job.shard),
      shards
    );
    const partitions = shards.map((index) =>
      partitionBrowserChecks(registry, `${index}/${shards.length}`)
    );
    assert.ok(partitions.every((partition) => partition.length <= 22));
    const assigned = partitions.flat();
    assert.equal(new Set(assigned).size, registry.length);
    assert.deepEqual(assigned.sort(), [...registry].sort());
  }
  assert.deepEqual(partitionBrowserChecks(registry), registry);
});

test('invalid, duplicate and empty browser partitions refuse instead of omitting checks', () => {
  for (const shard of [
    '0/4',
    '5/4',
    '1/0',
    '1/999',
    ' 1/4',
    '1/4 ',
    '1',
    'NaN/4',
    '1/9007199254740992',
  ]) {
    assert.throws(() => partitionBrowserChecks(registry, shard), /E2E_SHARD/u);
  }
  for (const checks of [[], ['same', 'same'], ['bad check'], null]) {
    assert.throws(() => partitionBrowserChecks(checks), /unique registry/u);
  }
});

test('the actual browser runner executes disjoint checks and propagates a failed shard', (t) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'ms-browser-shards-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(path.join(dir, 'js/scripts'), { recursive: true });
  mkdirSync(path.join(dir, 'js/tests/helpers'), { recursive: true });
  for (const name of ['run-browser-checks.mjs', 'browser-check-shards.mjs']) {
    writeFileSync(path.join(dir, 'js/scripts', name), source(name));
  }
  writeFileSync(
    path.join(dir, 'js/tests/helpers/e2e-reduced-effects.mjs'),
    '// isolated fixture\n'
  );
  const names = ['first', 'second', 'third', 'fourth'];
  writeFileSync(
    path.join(dir, 'js/scripts/browser-checks.json'),
    JSON.stringify(names)
  );
  writeFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify({
      scripts: Object.fromEntries(
        names.map((name) => [`test:e2e:${name}`, `node ${name}.mjs`])
      ),
    })
  );
  for (const name of names) {
    writeFileSync(
      path.join(dir, `${name}.mjs`),
      `console.log('executed:${name}'); if(process.env.MS_BROWSER_SHARD_FAILURE==='${name}') process.exitCode=1;\n`
    );
  }
  const invoke = (index, failure = '') => {
    const artifact = path.join(dir, `artifacts-${index}-${failure || 'pass'}`);
    const result = spawnSync('node', ['js/scripts/run-browser-checks.mjs'], {
      cwd: dir,
      encoding: 'utf8',
      env: {
        ...process.env,
        NODE_OPTIONS: '--max-old-space-size=384',
        E2E_SHARD: `${index}/4`,
        E2E_ARTIFACT_DIR: artifact,
        MS_BROWSER_SHARD_FAILURE: failure,
      },
    });
    return {
      result,
      artifact,
      summary: JSON.parse(readFileSync(path.join(artifact, 'summary.json'))),
    };
  };
  for (const [position, name] of names.entries()) {
    const { result, artifact, summary } = invoke(position + 1);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.deepEqual(summary.checks, [name]);
    assert.equal(summary.totalChecks, 4);
    assert.equal(summary.shard, `${position + 1}/4`);
    assert.deepEqual(summary.failures, []);
    assert.match(result.stdout, new RegExp(`executed:${name}`, 'u'));
    assert.equal(
      names.filter((entry) => existsSync(path.join(artifact, `${entry}.log`)))
        .length,
      1
    );
  }
  const { result, summary } = invoke(2, 'second');
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.deepEqual(summary.failures, ['second']);
});
