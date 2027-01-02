// Local installations opt in to an absolute start-agent executable, a
// trusted workspace and a subset of tools with native read-only modes.
import { execFile } from 'node:child_process';
import { access, mkdtemp, rm, stat, writeFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { promisify } from 'node:util';
import { classifyOrigin } from './cors-policy.js';

const tools = ['codex', 'claude', 'opencode'];
const loopback = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];
const execute = promisify(execFile);

export const localAgentRequest = (req, ctx) =>
  ctx.localUi === true &&
  !ctx.cloud &&
  loopback.includes(req.socket?.remoteAddress) &&
  /^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/u.test(req.headers.host) &&
  !req.headers.forwarded &&
  !req.headers['x-forwarded-for'] &&
  (classifyOrigin(req, []) === 'same' ||
    (req.method === 'GET' && !req.headers.origin));

export const agentConfig = async (env = process.env) => {
  const command = env.MS_AGENT_COMMANDER;
  const cwd = env.MS_AGENT_WORKSPACE;
  const enabled = (env.MS_AGENT_TOOLS ?? 'codex').split(/[,\s]+/u);
  const allowed = tools.filter((tool) => enabled.includes(tool));
  if (!isAbsolute(command ?? '') || !isAbsolute(cwd ?? '') || !allowed.length) {
    return null;
  }
  try {
    await access(command, constants.X_OK);
    if ((await stat(command)).isFile() && (await stat(cwd)).isDirectory()) {
      return { command, cwd, tools: allowed };
    }
  } catch {
    // Do not disclose local paths or process errors.
  }
  return null;
};

export const validAgentInput = (input, config) =>
  config.tools.includes(input?.tool) &&
  typeof input.prompt === 'string' &&
  input.prompt.trim().length > 0 &&
  input.prompt.length <= 32000 &&
  (input.model === '' ||
    (typeof input.model === 'string' &&
      /^[a-zA-Z0-9][a-zA-Z0-9_./:#-]{0,127}$/u.test(input.model)));

export const agentReply = (result) => {
  const message = result?.choices?.[0]?.message;
  return result?.success === true &&
    result.status === 'settled' &&
    message?.role === 'assistant' &&
    typeof message.content === 'string' &&
    message.content.trim()
    ? message.content
    : null;
};

// The prompt, model and tool are the only inputs from the browser. Keep
// message content out of argv, and server credentials out of the child env.
const agentEnvironment = () =>
  Object.fromEntries(
    ['PATH', 'HOME', 'USER', 'LANG', 'TMPDIR', 'XDG_CONFIG_HOME']
      .filter((name) => process.env[name] !== undefined)
      .map((name) => [name, process.env[name]])
  );

export const runWorkspaceAgent = async (config, input, run = execute) => {
  if (!validAgentInput(input, config)) {
    throw new Error('Invalid agent request.');
  }
  const dir = await mkdtemp(join(tmpdir(), 'ms-agent-'));
  try {
    const file = join(dir, 'message.txt');
    await writeFile(file, input.prompt, { mode: 0o600 });
    const args = [
      '--no-config',
      '--tool',
      input.tool,
      '--working-directory',
      config.cwd,
      '--read-only',
      '--prompt-file',
      file,
      '--timeout-ms',
      '120000',
      '--close-timeout-ms',
      '5000',
      '--result-json',
    ];
    if (input.model) {
      args.push('--model', input.model);
    }
    const { stdout } = await run(config.command, args, {
      cwd: config.cwd,
      env: agentEnvironment(),
      timeout: 135000,
      maxBuffer: 2 * 1024 * 1024,
      shell: false,
    });
    return agentReply(JSON.parse(stdout));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
};
