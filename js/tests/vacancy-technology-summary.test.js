import test from 'node:test';
import assert from 'node:assert/strict';
import { createVacancyCommands } from '../src/cli/vacancy-commands.js';
import { confirmedTechnologyAnalysis } from '../src/jobs/technology-result.js';
import { modelFingerprint } from '../src/automation/answer-model-context.js';
import { decodeWire, LINO_BINARY, LINO_TEXT } from '../src/transport/lino.js';
import { withRoutes, wirePost } from './helpers/vacancy-routes.mjs';
import {
  technologyFixture,
  technologyVacancies,
} from '../../experiments/issue-56/technology-fixture.mjs';

test('cached reports count candidate-specific technology observations once per vacancy', async () => {
  const vacancies = technologyVacancies();
  vacancies[0].skills.push('NPM', 'npm', 'Kubernets');
  vacancies[1].skills.push('NPM', 'Kubernets');
  const { store, input, artifactRoot, close } = await technologyFixture({
    vacancies,
  });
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
    const { reviewSummary } = output.pop().analysis;
    assert.ok(
      reviewSummary,
      'The saved report must contain corpus review counts'
    );
    assert.ok(
      reviewSummary.missing.some(
        (row) => row.canonical === 'React Native' && row.count === 1
      )
    );
    assert.deepEqual(reviewSummary.aliasSuggestions, [
      { spelling: 'Postgres', canonical: 'PostgreSQL', count: 2 },
    ]);
    assert.deepEqual(reviewSummary.ambiguous, [
      { spelling: 'NPM', candidates: ['Nginx Proxy Manager', 'npm'], count: 2 },
    ]);
    assert.deepEqual(reviewSummary.spellingSuggestions, [
      { spelling: 'Kubernets', candidates: ['Kubernetes'], count: 2 },
    ]);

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
            analyzed.value.analysis.reviewSummary,
            reviewSummary
          );
          const response = await fetch(
            `${base}/api/vacancies/technology-analysis-stored?browserSlot=jobs`,
            { headers: { accept: type } }
          );
          assert.equal(response.status, 200);
          assert.deepEqual(
            await confirmedTechnologyAnalysis(
              decodeWire(await response.arrayBuffer(), type)
            ),
            analyzed.value
          );
        }
        assert.deepEqual(calls, []);
      },
      { store, service: { artifactRoot, openSession } }
    );

    const { analysis } = await store.get('jobs-technology-analysis:jobs');
    const {
      reviewSummary: _reviewSummary,
      fingerprint: _fingerprint,
      capturedAt,
      ...content
    } = analysis;
    const signed = async (value) => ({
      analysis: {
        ...value,
        capturedAt,
        fingerprint: await modelFingerprint(value),
      },
    });
    const changed = {
      ...content,
      reviewSummary: {
        ...reviewSummary,
        ambiguous: [{ ...reviewSummary.ambiguous[0], count: 1 }],
      },
    };
    await assert.rejects(confirmedTechnologyAnalysis(await signed(changed)), {
      code: 'jobs-technology-unconfirmed',
    });
    const legacy = await signed(content);
    assert.deepEqual(await confirmedTechnologyAnalysis(legacy), legacy);
  } finally {
    await close();
  }
});
