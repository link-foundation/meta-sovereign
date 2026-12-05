import test from 'node:test';
import assert from 'node:assert/strict';
import { createAssignmentPublisher } from '../src/assignments/service.js';
import { createAssignmentSourceReader } from '../src/assignments/source-reader.js';
import { markdownAssignmentLinks } from '../src/assignments/source-markdown-links.js';
import { assignmentSourceReceipt } from '../src/assignments/source.js';
import { assignmentIssueMarker } from '../src/assignments/records.js';
import { rememberFormAssignment } from '../src/forms/assignment-store.js';
import { createFormsApi } from '../src/web/forms-api.js';
import {
  assignmentPublisherFixture,
  assignmentModelResult,
} from '../../experiments/issue-56/assignment-publisher-fixture.mjs';

const sourceUrl = 'https://instructions.example.test/task';
const appendixUrl = 'https://instructions.example.test/appendix';
const examplesUrl = 'https://instructions.example.test/examples';
const text =
  'Design a warehouse inventory proposal. Account for damaged packages and describe a daily reconciliation process. Limit the written proposal to three pages and retain all validation requirements.';
const source = () => ({
  requestedUrl: sourceUrl,
  url: sourceUrl,
  title: 'Linked inventory instructions',
  text,
  capturedAt: '2026-01-01T00:00:00Z',
  complete: true,
  scope: 'visible-document-text',
});

const environment = async (t, options = {}) => {
  const env = await assignmentPublisherFixture();
  t.after(env.publisher.stop);
  const reads = [];
  const publisher = createAssignmentPublisher({
    ...env,
    readSource: async (url, { signal }) => {
      assert.equal(signal.aborted, false);
      reads.push(url);
      return source();
    },
    ...options,
  });
  t.after(publisher.stop);
  return { ...env, publisher, reads };
};

test('linked instructions reach private model context and frozen source proof', async (t) => {
  const env = await environment(t);
  const { draft } = await env.publisher.draft({ ...env.input, sourceUrl });
  assert.deepEqual(env.reads, [sourceUrl]);
  assert.ok(env.state.modelCalls[0].prompt.includes(text));
  assert.equal(draft.sourceEvidence.requestedUrl, sourceUrl);
  assert.equal(draft.sourceEvidence.url, sourceUrl);
  assert.equal(draft.sourceEvidence.title, source().title);
  assert.match(draft.sourceEvidence.fingerprint, /^[a-f\d]{64}$/u);
  assert.ok(!JSON.stringify(draft).includes(text));
  assert.equal((await env.store.get(draft.id)).source.text, text);
  assert.ok(!env.state.calls.includes('create'));
});

test('inspection only reads explicitly selected instruction documents and exposes the next links', async (t) => {
  const reads = [];
  const env = await environment(t, {
    readSource: async (url) => {
      reads.push(url);
      return {
        ...source(),
        requestedUrl: url,
        url,
        instructionLinks:
          url === sourceUrl
            ? [{ label: 'Assignment instructions', url: appendixUrl }]
            : [{ label: 'Task examples', url: examplesUrl }],
      };
    },
  });
  const root = await env.publisher.inspectSource({ sourceUrl });
  assert.deepEqual(reads, [sourceUrl]);
  assert.equal(root.state, 'source-inspected');
  assert.deepEqual(root.documents[0].links, [
    { label: 'Assignment instructions', url: appendixUrl },
  ]);
  const selected = await env.publisher.inspectSource({
    sourceUrl,
    sourceLinks: [{ from: sourceUrl, url: appendixUrl }],
  });
  assert.deepEqual(reads, [sourceUrl, sourceUrl, appendixUrl]);
  assert.deepEqual(
    selected.documents.map(({ evidence }) => evidence.url),
    [sourceUrl, appendixUrl]
  );
  assert.deepEqual(selected.documents[1].links, [
    { label: 'Task examples', url: examplesUrl },
  ]);
  assert.ok(!JSON.stringify(selected).includes(text));
  assert.equal(env.state.modelCalls.length, 0);
  assert.deepEqual(env.state.calls, []);
});

test('inspection rejects a missing, repeated or out-of-order instruction link before visiting it', async (t) => {
  const reads = [];
  const env = await environment(t, {
    readSource: async (url) => {
      reads.push(url);
      return {
        ...source(),
        instructionLinks: [
          { label: 'Assignment instructions', url: appendixUrl },
        ],
      };
    },
  });
  for (const [sourceLinks, code] of [
    [[{ from: sourceUrl, url: examplesUrl }], 'assignment-source-changed'],
    [[{ from: appendixUrl, url: examplesUrl }], 'assignment-source-changed'],
    [[{ from: sourceUrl, url: sourceUrl }], 'assignment-input'],
  ]) {
    await assert.rejects(
      env.publisher.inspectSource({ sourceUrl, sourceLinks }),
      { code }
    );
  }
  assert.deepEqual(reads, [sourceUrl, sourceUrl]);
  assert.equal(env.state.modelCalls.length, 0);
});

test('Markdown source discovery exposes inline and referenced task links without code or hidden comments', async () => {
  const markdown = [
    '[Assignment instructions](/appendix#section)',
    '[Task instructions for exports][export]',
    '[export]: <./examples> "Export examples"',
    '![Assignment instructions](/image)',
    '<!-- [Assignment instructions](/comment) -->',
    '`[Assignment instructions](/code)`',
    '~~~~markdown',
    '[Assignment instructions](/fence)',
    '~~~~',
    '    [Assignment instructions](/indented)',
    '[Assignment instructions](javascript:alert)',
    '[Regular site link](/footer)',
  ].join('\n');
  const links = [
    { label: 'Assignment instructions', url: appendixUrl },
    { label: 'Task instructions for exports', url: examplesUrl },
  ];
  assert.deepEqual(markdownAssignmentLinks(markdown, sourceUrl), {
    instructionLinks: links,
  });
  const { read } = reader({
    commander: {
      evaluate: async () => ({ ...source(), markdown: true, text: markdown }),
    },
  });
  assert.deepEqual(
    (await read(sourceUrl, { discover: true })).instructionLinks,
    links
  );
  assert.equal((await read(sourceUrl)).instructionLinks, undefined);
  const expanded = [...Array(9).keys()]
    .map((i) => `[Assignment instructions](/link-${i})`)
    .join('\n');
  assert.deepEqual(markdownAssignmentLinks(expanded, sourceUrl), {
    linksComplete: false,
  });
});

test('instruction graph refuses a redirect cycle and a combined text overflow', async (t) => {
  for (const variant of ['cycle', 'text-limit']) {
    const env = await environment(t, {
      readSource: async (url) => ({
        ...source(),
        requestedUrl: url,
        url: variant === 'cycle' ? sourceUrl : url,
        text: 'a'.repeat(16000),
        instructionLinks:
          url === sourceUrl
            ? [{ label: 'Assignment instructions', url: appendixUrl }]
            : [],
      }),
    });
    await assert.rejects(
      env.publisher.draft({
        ...env.input,
        sourceUrl,
        sourceLinks: [{ from: sourceUrl, url: appendixUrl }],
      }),
      {
        code:
          variant === 'cycle'
            ? 'assignment-source-changed'
            : 'assignment-source-unreadable',
      }
    );
    assert.equal(env.state.modelCalls.length, 0);
    assert.deepEqual(env.state.calls, []);
  }
});

test('a selected appendix is part of the private model context and draft recovery', async (t) => {
  const reads = [];
  const appendix =
    'Include a four-column incident triage table and justify the retention window.';
  const env = await environment(t, {
    readSource: async (url) => {
      reads.push(url);
      return {
        ...source(),
        requestedUrl: url,
        url,
        text: url === sourceUrl ? text : appendix,
        instructionLinks:
          url === sourceUrl
            ? [{ label: 'Assignment instructions', url: appendixUrl }]
            : [],
      };
    },
  });
  const { draft } = await env.publisher.draft({
    ...env.input,
    sourceUrl,
    sourceLinks: [{ from: sourceUrl, url: appendixUrl }],
  });
  assert.deepEqual(reads, [sourceUrl, appendixUrl]);
  assert.ok(env.state.modelCalls[0].prompt.includes(appendix));
  assert.ok(!JSON.stringify(draft).includes(appendix));
  assert.equal(draft.sourceEvidence.additional[0].from, sourceUrl);
  assert.equal(draft.sourceEvidence.additional[0].document.url, appendixUrl);
  assert.deepEqual((await env.publisher.restore(env.input)).draft, draft);
  assert.deepEqual(reads, [sourceUrl, appendixUrl]);
  const record = await env.store.get(draft.id);
  record.source.additional[0].document.text += ' An unseen requirement.';
  await env.store.put(record);
  await assert.rejects(env.publisher.publish({ draftId: draft.id }), {
    code: 'assignment-source-changed',
  });
  assert.ok(!env.state.calls.includes('create'));
});

test('a discovered instruction link requires an explicit readable source before drafting', async (t) => {
  const env = await environment(t);
  env.input.inspection.frames[0].assignmentInstructionLinks = [sourceUrl];
  const assignment = await rememberFormAssignment(
    env.store,
    env.input.inspection
  );
  const input = { ...env.input, revision: assignment.revision };
  await assert.rejects(env.publisher.draft(input), {
    code: 'assignment-source-required',
  });
  assert.equal(env.state.modelCalls.length, 0);
  assert.deepEqual(env.reads, []);
  assert.deepEqual(env.state.calls, []);
  const { draft } = await env.publisher.draft({ ...input, sourceUrl });
  assert.equal(draft.sourceEvidence.requestedUrl, sourceUrl);
  assert.deepEqual(env.reads, [sourceUrl]);
  assert.equal(env.state.modelCalls.length, 1);
});

test('six words copied from linked instructions cannot become a publishable draft', async (t) => {
  const phrase =
    'Account for damaged packages and describe a daily reconciliation process';
  const env = await environment(t, {
    modelRunner: async () => ({
      ...assignmentModelResult,
      body: `${assignmentModelResult.body} ${phrase}.`,
    }),
  });
  await assert.rejects(env.publisher.draft({ ...env.input, sourceUrl }), {
    code: 'assignment-copied',
  });
  assert.equal(
    (await env.store.query((row) => row.id.startsWith('assignment-draft:')))
      .length,
    0
  );
});

test('copy checking includes the linked document title', async (t) => {
  const title = 'Warehouse inventory audit and daily reconciliation';
  const env = await environment(t, {
    readSource: async () => ({ ...source(), title }),
    modelRunner: async () => ({ ...assignmentModelResult, title }),
  });
  await assert.rejects(env.publisher.draft({ ...env.input, sourceUrl }), {
    code: 'assignment-copied',
  });
});

test('invalid linked source URLs refuse before any model invocation', async (t) => {
  const env = await environment(t);
  for (const url of [
    'file:///tmp/owner-document',
    'javascript:alert(1)',
    '/relative',
  ]) {
    await assert.rejects(env.publisher.draft({ ...env.input, sourceUrl: url }));
  }
  assert.equal(env.state.modelCalls.length, 0);
  assert.deepEqual(env.reads, []);
});

test('restore and publication use the frozen private source without a second read', async (t) => {
  const env = await environment(t);
  const { draft } = await env.publisher.draft({ ...env.input, sourceUrl });
  const restored = await env.publisher.restore(env.input);
  assert.deepEqual(restored.draft.sourceEvidence, draft.sourceEvidence);
  assert.equal((await env.publisher.publish({ draftId: draft.id })).ok, true);
  assert.deepEqual(env.reads, [sourceUrl]);
  assert.equal(env.state.modelCalls.length, 1);
  assert.equal(env.state.issues.length, 1);
  assert.equal(env.state.issues[0].title, draft.title);
  assert.equal(
    env.state.issues[0].body,
    `${draft.body}\n\n${await assignmentIssueMarker(draft.assignmentId, draft.target)}`
  );
});

test('changed private instruction text prevents restoration and GitHub writes', async (t) => {
  const env = await environment(t);
  const { draft } = await env.publisher.draft({ ...env.input, sourceUrl });
  const record = await env.store.get(draft.id);
  record.source.text += ' A later unseen requirement.';
  await env.store.put(record);
  await assert.rejects(env.publisher.restore(env.input), {
    code: 'assignment-source-changed',
  });
  await assert.rejects(env.publisher.publish({ draftId: draft.id }), {
    code: 'assignment-source-changed',
  });
  assert.ok(!env.state.calls.includes('create'));
});

test('publication checks linked-source copying again before any GitHub mutation', async (t) => {
  const env = await environment(t);
  const { draft } = await env.publisher.draft({ ...env.input, sourceUrl });
  const record = await env.store.get(draft.id);
  record.draft.body +=
    ' Account for damaged packages and describe a daily reconciliation process.';
  await env.store.put(record);
  await assert.rejects(env.publisher.publish({ draftId: draft.id }), {
    code: 'assignment-copied',
  });
  assert.ok(!env.state.calls.includes('create'));
});

test('incomplete, blocked and malformed source receipts cannot reach a model', async (t) => {
  for (const change of [
    { complete: false },
    { blocked: true },
    { scope: 'guessed' },
    { requestedUrl: 'https://other.example.test/' },
    { capturedAt: 'invalid' },
    { text: '' },
    { text: 'x'.repeat(30001) },
  ]) {
    const env = await environment(t, {
      readSource: async () => ({ ...source(), ...change }),
    });
    await assert.rejects(env.publisher.draft({ ...env.input, sourceUrl }));
    assert.equal(env.state.modelCalls.length, 0);
    assert.equal(env.state.calls.length, 0);
  }
});

const ready = { navigated: true, verified: true, status: 'ready' };
const reader = (options = {}) => {
  const calls = [];
  const read = createAssignmentSourceReader({
    store: {},
    openSession: async (policy) => {
      calls.push(policy);
      return {
        commander: {
          goto: async () => ready,
          evaluate: async () => source(),
          ...options.commander,
        },
        close: async () => calls.push('closed'),
        ...options.session,
      };
    },
  });
  return { read, calls };
};
test('instruction reader owns a separate policy browser and permits evidenced redirects', async () => {
  const { read, calls } = reader({
    commander: {
      evaluate: async () => ({
        ...source(),
        url: 'https://resolved.example.test/task',
      }),
    },
  });
  const result = await read(sourceUrl);
  assert.equal(result.url, 'https://resolved.example.test/task');
  assert.equal(calls[0].platform, 'forms');
  assert.equal(calls[0].useCase, 'assignments');
  assert.equal(calls[0].slot, 'assignment-source');
  assert.equal(Object.hasOwn(calls[0], 'headless'), false);
  assert.equal(calls.at(-1), 'closed');
});

test('unconfirmed navigation never reads stale document text and closes ownership', async () => {
  for (const outcome of [
    undefined,
    { ...ready, verified: false },
    { ...ready, navigated: false },
    { ...ready, status: 'failed' },
  ]) {
    const { read, calls } = reader({
      commander: {
        goto: async () => outcome,
        evaluate: async () => assert.fail('must not read stale page'),
      },
    });
    await assert.rejects(read(sourceUrl), {
      code: 'assignment-source-unavailable',
    });
    assert.equal(calls.at(-1), 'closed');
  }
});

test('HTTP error responses refuse even when navigation reports ready', async () => {
  const frame = {};
  const listeners = new Map();
  const { read, calls } = reader({
    session: {
      page: {
        mainFrame: () => frame,
        on: (event, callback) => {
          listeners.set(event, callback);
        },
        off: (event, callback) => {
          assert.equal(listeners.get(event), callback);
          listeners.delete(event);
        },
      },
    },
    commander: {
      goto: async () => {
        listeners.get('response')({
          frame: () => frame,
          status: () => 403,
          request: () => ({ isNavigationRequest: () => true }),
        });
        return ready;
      },
      evaluate: async () => assert.fail('must not read error page'),
    },
  });
  await assert.rejects(read(sourceUrl), {
    code: 'assignment-source-unavailable',
  });
  assert.equal(listeners.size, 0);
  assert.equal(calls.at(-1), 'closed');
});

test('browser draft receipts require matching bounded source evidence', async (t) => {
  const env = await environment(t);
  const input = { ...env.input, sourceUrl };
  const preview = await env.publisher.draft(input);
  const api = (value) =>
    createFormsApi({
      report: async () => value,
      get: async () => null,
      local: {},
    });
  assert.equal(
    (await api(preview).draftFormAssignment(input)).draft.id,
    preview.draft.id
  );
  assert.equal(
    (
      await api({ ...preview, attempted: false }).restoreFormAssignment(
        env.input
      )
    ).draft.id,
    preview.draft.id
  );
  for (const sourceEvidence of [
    undefined,
    { ...preview.draft.sourceEvidence, requestedUrl: 'https://other.test/' },
    { ...preview.draft.sourceEvidence, fingerprint: 'invalid' },
    { ...preview.draft.sourceEvidence, url: 'javascript:alert(1)' },
  ]) {
    await assert.rejects(
      api({
        ...preview,
        draft: { ...preview.draft, sourceEvidence },
      }).draftFormAssignment(input)
    );
  }
  await assert.rejects(api(preview).draftFormAssignment(env.input));
  const receipt = await assignmentSourceReceipt(source(), sourceUrl);
  assert.equal(Object.hasOwn(receipt.evidence, 'text'), false);
});

test('browser drafts retain confirmed document refusals and reject unknown outcomes', async (t) => {
  const env = await environment(t);
  const input = { ...env.input, sourceUrl };
  for (const code of [
    'assignment-source-unreadable',
    'assignment-source-unavailable',
    'assignment-source-timeout',
    'assignment-review-changed',
    'unknown-provider-failure',
  ]) {
    const api = createFormsApi({
      report: async () => ({ ok: false, code }),
      get: async () => null,
      local: {},
    });
    await assert.rejects(api.draftFormAssignment(input), {
      code: code.startsWith('assignment-') ? code : 'assignment-unconfirmed',
    });
  }
});
