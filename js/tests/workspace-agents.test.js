import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { handleWorkspaceAgents } from '../src/server/workspace-agents-route.js';
import { bindWire } from '../src/server/wire.js';
import { LINO_TEXT, encodeWire, decodeWire } from '../src/transport/lino.js';
import {
  agentConfig,
  agentReply,
  localAgentRequest,
  runWorkspaceAgent,
  validAgentInput,
} from '../src/server/workspace-agents.js';
import {
  agentPrompt,
  finishAgentTurn,
  newAgentThread,
  startAgentTurn,
} from '../src/web/workspace-agents-model.js';

const config = {
  command: process.execPath,
  cwd: tmpdir(),
  tools: ['codex', 'opencode'],
};
const input = {
  prompt: 'private fixture\n--tool another',
  tool: 'opencode',
  model: 'provider/test-1',
};
const result = {
  success: true,
  status: 'settled',
  choices: [{ message: { role: 'assistant', content: 'reply' } }],
};

test('local agent calls require an explicitly configured trusted app', async () => {
  assert.equal(await agentConfig({}), null);
  assert.deepEqual(
    await agentConfig({
      MS_AGENT_COMMANDER: config.command,
      MS_AGENT_WORKSPACE: config.cwd,
      MS_AGENT_TOOLS: 'opencode, arbitrary, codex',
    }),
    config
  );
  const req = {
    method: 'POST',
    socket: { remoteAddress: '127.0.0.1' },
    headers: { host: 'localhost:8000', origin: 'http://localhost:8000' },
  };
  const ctx = { localUi: true };
  assert.equal(localAgentRequest(req, ctx), true);
  assert.equal(localAgentRequest(req, { ...ctx, cloud: {} }), false);
  assert.equal(localAgentRequest(req, {}), false);
  for (const headers of [
    { origin: undefined },
    { origin: 'https://example.org' },
    { 'x-forwarded-for': '192.0.2.1' },
  ]) {
    const request = { ...req, headers: { ...req.headers, ...headers } };
    assert.equal(localAgentRequest(request, ctx), false);
  }
  req.socket.remoteAddress = '192.0.2.1';
  assert.equal(localAgentRequest(req, ctx), false);
});

test('agent bridge accepts only enabled tools and bounded text', () => {
  for (const invalid of [
    { tool: 'claude' },
    { tool: '../codex' },
    { model: '--bypass' },
    { model: 'another flag' },
    { prompt: ' ' },
    { prompt: 'a'.repeat(32001) },
  ]) {
    assert.equal(validAgentInput({ ...input, ...invalid }, config), false);
  }
});

test('Commander receives a private prompt file and fixed read-only flags', async () => {
  let path;
  const run = async (command, args, options) => {
    assert.equal(command, config.command);
    assert.equal(options.shell, false);
    assert.equal(options.cwd, config.cwd);
    assert.equal(args.includes(input.prompt), false);
    assert.ok(args.includes('--read-only'));
    assert.ok(args.includes('--no-config'));
    assert.ok(args.includes('--result-json'));
    path = args[args.indexOf('--prompt-file') + 1];
    assert.equal(await readFile(path, 'utf8'), input.prompt);
    return { stdout: JSON.stringify(result) };
  };
  assert.equal(await runWorkspaceAgent(config, input, run), 'reply');
  await assert.rejects(stat(path), { code: 'ENOENT' });
  await assert.rejects(
    runWorkspaceAgent(config, input, async (...args) => {
      await run(...args);
      throw new Error('timeout');
    }),
    /timeout/u
  );
  await assert.rejects(stat(path), { code: 'ENOENT' });
});

test('a successful process without settled assistant text is unconfirmed', () => {
  for (const invalid of [
    { success: false },
    { status: 'no_work' },
    { choices: [] },
    { choices: [{ message: { role: 'assistant', content: '  ' } }] },
  ]) {
    assert.equal(agentReply({ ...result, ...invalid }), null);
  }
});

test('follow-ups replay only settled turns and preserve edits during send', () => {
  const first = newAgentThread('question');
  assert.equal(agentPrompt(first), 'question');
  const pending = { ...startAgentTurn(first), draft: 'next question' };
  const done = finishAgentTurn(pending, 'answer');
  assert.deepEqual(JSON.parse(agentPrompt(done)), {
    history: [{ question: 'question', reply: 'answer' }],
    question: 'next question',
  });
  const failed = finishAgentTurn(pending, null, 'uncertain');
  assert.equal(failed.draft, 'question\n\nnext question');
  assert.equal(failed.error, 'uncertain');
  assert.equal(failed.turns.length, 0);
  assert.equal(agentPrompt(newAgentThread('new')), 'new');
});

test(
  'local Lino route runs an isolated CLI fixture and returns only reply text',
  {
    skip: process.platform === 'win32',
  },
  async () => {
    const dir = await mkdtemp(join(tmpdir(), 'agent-test-'));
    const executable = join(dir, 'start-agent');
    const env = {
      MS_AGENT_COMMANDER: executable,
      MS_AGENT_WORKSPACE: dir,
      MS_AGENT_TOOLS: 'opencode',
    };
    const saved = { ...process.env };
    try {
      await writeFile(
        executable,
        `#!/usr/bin/env node\nconsole.log(JSON.stringify(${JSON.stringify(result)}));\n`,
        { mode: 0o700 }
      );
      Object.assign(process.env, env);
      const req = Readable.from([Buffer.from(encodeWire(input, LINO_TEXT))]);
      req.method = 'POST';
      req.socket = { remoteAddress: '127.0.0.1' };
      req.headers = {
        host: 'localhost:8000',
        origin: 'http://localhost:8000',
        accept: LINO_TEXT,
        'content-type': LINO_TEXT,
      };
      let response;
      const res = {
        setHeader() {},
        writeHead(status) {
          assert.equal(status, 200);
        },
        end(body) {
          response = decodeWire(body, LINO_TEXT);
        },
      };
      bindWire(req, res);
      await handleWorkspaceAgents(req, res, { localUi: true });
      assert.deepEqual(response, { ok: true, reply: 'reply' });
    } finally {
      for (const key of Object.keys(env)) {
        if (saved[key] === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = saved[key];
        }
      }
      await rm(dir, { recursive: true, force: true });
    }
  }
);
