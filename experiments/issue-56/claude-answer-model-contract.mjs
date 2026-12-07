import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createLocalAnswerModel } from '../../js/src/automation/local-answer-model.js';

const authenticatedFixture = !process.argv.includes('--unauthenticated');
const config = await mkdtemp(join(tmpdir(), 'meta-56-claude-contract-'));
const answer = { answer: '[clarify]' };
const prompt = 'Synthetic candidate Example did not provide a starting date.';
const events = [];
const server = createServer(async (request, response) => {
  try {
    assert.equal(request.method, 'POST');
    assert.equal(
      new URL(request.url, 'http://127.0.0.1').pathname,
      '/v1/messages'
    );
    assert.equal(request.headers['x-api-key'], 'synthetic-fixture-key');
    assert.equal(events.length, 0, 'exactly one fixture request');
    let body = '';
    for await (const chunk of request) {
      body += chunk;
      assert.ok(body.length <= 256 * 1024);
    }
    const data = JSON.parse(body);
    assert.equal(data.stream, true);
    assert.deepEqual(
      data.tools?.map((tool) => tool.name),
      ['StructuredOutput']
    );
    assert.ok(body.includes(prompt));
    events.push({ type: 'tool_use', stream: true, receivedPrompt: true });
    const message = {
      id: 'msg_meta56_synthetic',
      type: 'message',
      role: 'assistant',
      model: data.model,
      content: [],
      stop_reason: null,
      stop_sequence: null,
      usage: { input_tokens: 32, output_tokens: 0 },
    };
    const block = {
      type: 'tool_use',
      id: 'tool_meta56_synthetic',
      name: 'StructuredOutput',
      input: {},
    };
    const delta = {
      type: 'input_json_delta',
      partial_json: JSON.stringify(answer),
    };
    response.setHeader('content-type', 'text/event-stream');
    for (const [type, fields] of [
      ['message_start', { message }],
      ['content_block_start', { index: 0, content_block: block }],
      ['content_block_delta', { index: 0, delta }],
      ['content_block_stop', { index: 0 }],
      [
        'message_delta',
        {
          delta: { stop_reason: 'tool_use', stop_sequence: null },
          usage: { output_tokens: 8 },
        },
      ],
      ['message_stop', {}],
    ]) {
      response.write(
        `event: ${type}\ndata: ${JSON.stringify({ type, ...fields })}\n\n`
      );
    }
    response.end();
  } catch (error) {
    console.error(JSON.stringify({ fixtureError: error.code ?? error.name }));
    response.writeHead(400).end();
  }
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
let envelope;
const runner = createLocalAnswerModel({
  start: (command, args, options) => {
    const child = spawn(command, args, {
      ...options,
      cwd: config,
      env: {
        PATH: process.env.PATH,
        CI: 'true',
        CLAUDE_CONFIG_DIR: config,
        CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
        ANTHROPIC_BASE_URL: `http://127.0.0.1:${server.address().port}`,
        HTTP_PROXY: 'http://127.0.0.1:1',
        HTTPS_PROXY: 'http://127.0.0.1:1',
        NO_PROXY: '127.0.0.1',
        ...(authenticatedFixture
          ? { ANTHROPIC_API_KEY: 'synthetic-fixture-key' }
          : {}),
      },
    });
    let observed = '';
    child.stdout.on('data', (chunk) => {
      if (observed.length <= 128 * 1024) {
        observed += chunk;
      }
    });
    child.once('close', (exitCode) => {
      try {
        const output = JSON.parse(observed);
        const rows = Array.isArray(output) ? output : [output];
        envelope = {
          exitCode,
          shape: Array.isArray(output) ? 'array' : 'object',
          rowTypes: rows.map((row) => row.type),
          authenticationFailed: rows.some(
            (row) => row.error === 'authentication_failed'
          ),
          finalStructuredOutput: Object.hasOwn(
            rows.at(-1),
            'structured_output'
          ),
          finalError: rows.at(-1).is_error,
          finalAuthenticationDiagnostic:
            rows.at(-1).result?.includes('Not logged in') ?? false,
        };
      } catch {
        envelope = { exitCode, shape: 'invalid' };
      }
    });
    return child;
  },
});
let outcome;
try {
  const result = await runner.draft({
    prompt,
    system: 'Return {"answer":"[clarify]"} when the starting date is unknown.',
    schema: {
      type: 'object',
      required: ['answer'],
      additionalProperties: false,
      properties: { answer: { type: 'string' } },
    },
    settings: { model: 'sonnet', timeoutMs: 12000 },
  });
  outcome =
    result?.answer === answer.answer ? 'clarification' : 'unexpected-draft';
} catch (error) {
  outcome = error.code;
} finally {
  await runner.stop();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  await rm(config, { recursive: true, force: true });
}
console.log(
  JSON.stringify({ authenticatedFixture, outcome, envelope, events })
);
if (authenticatedFixture) {
  assert.equal(outcome, 'clarification');
  assert.ok(events.some((event) => event.receivedPrompt));
} else {
  assert.equal(outcome, 'answer-model-authentication');
  assert.deepEqual(events, []);
}
