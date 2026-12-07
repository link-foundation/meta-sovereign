import test from 'node:test';
import assert from 'node:assert/strict';
import { createVacancyCommands } from '../src/cli/vacancy-commands.js';
import { confirmedTechnologyAnalysis } from '../src/jobs/technology-result.js';
import { modelFingerprint } from '../src/automation/answer-model-context.js';
import { decodeWire, LINO_BINARY, LINO_TEXT } from '../src/transport/lino.js';
import { withRoutes, wirePost } from './helpers/vacancy-routes.mjs';
import { requirementFixture } from '../../experiments/issue-56/vacancy-requirements-fixture.mjs';

const expected = {
  applied: 1,
  lines: [
    { value: 'Code review', count: 2 },
    { value: '3 years of commercial experience', count: 1 },
    { value: 'Опыт проектирования распределённых систем', count: 1 },
  ],
  categories: [
    { value: 'review', count: 2 },
    { value: 'commercialExperience', count: 1 },
    { value: 'distributedSystems', count: 1 },
  ],
};

test('cached requirement statistics deduplicate employer lines through CLI and both Lino encodings', async () => {
  const { store, input, artifactRoot, close } = await requirementFixture();
  const openSession = () => assert.fail('Cached report opened a provider');
  try {
    const output = [];
    const commands = createVacancyCommands({
      artifactRoot,
      openStore: async () => store,
      openSession,
    });
    const capture = (value) => output.push(decodeWire(value));
    assert.equal(
      await commands['vacancies-technology-catalog']({}, capture),
      0
    );
    const { revision } = output.pop();
    assert.equal(
      await commands['vacancies-technology-analyze'](
        { 'export-id': input.exportId, resume: input.hash, revision },
        capture
      ),
      0
    );
    assert.deepEqual(output.pop().analysis.requirementSummary, expected);

    await withRoutes(
      async (base, calls) => {
        for (const type of [LINO_TEXT, LINO_BINARY]) {
          const analyzed = await wirePost(
            base,
            'technology-analyze',
            { ...input, revision },
            type
          );
          assert.equal(analyzed.status, 200);
          assert.deepEqual(
            analyzed.value.analysis.requirementSummary,
            expected
          );
          const response = await fetch(
            `${base}/api/vacancies/technology-analysis-stored?browserSlot=jobs`,
            { headers: { accept: type } }
          );
          assert.equal(response.status, 200);
          const stored = decodeWire(await response.arrayBuffer(), type);
          assert.deepEqual(
            await confirmedTechnologyAnalysis(stored),
            analyzed.value
          );
        }
        assert.deepEqual(calls, []);
      },
      { store, service: { artifactRoot, openSession } }
    );

    const analysis = (await store.get('jobs-technology-analysis:jobs'))
      .analysis;
    const {
      requirementSummary,
      requirementSummaryVersion,
      fingerprint: _fingerprint,
      capturedAt,
      ...content
    } = analysis;
    const changed = {
      ...content,
      requirementSummaryVersion,
      requirementSummary: { ...requirementSummary, applied: 2 },
    };
    await assert.rejects(
      confirmedTechnologyAnalysis({
        analysis: {
          ...changed,
          capturedAt,
          fingerprint: await modelFingerprint(changed),
        },
      }),
      { code: 'jobs-technology-unconfirmed' }
    );
    const legacy = {
      ...content,
      capturedAt,
      fingerprint: await modelFingerprint(content),
    };
    assert.deepEqual(await confirmedTechnologyAnalysis({ analysis: legacy }), {
      analysis: legacy,
    });
  } finally {
    await close();
  }
});
