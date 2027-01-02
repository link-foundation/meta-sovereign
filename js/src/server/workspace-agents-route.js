import { json, readBody } from './util.js';
import { LINO_TYPES, mediaType } from '../transport/lino.js';
import {
  agentConfig,
  localAgentRequest,
  runWorkspaceAgent,
  validAgentInput,
} from './workspace-agents.js';

let running = false;

export const handleWorkspaceAgents = async (req, res, ctx) => {
  res.setHeader('cache-control', 'no-store');
  if (!localAgentRequest(req, ctx)) {
    return json(res, 403, { error: 'Open the local workspace to use agents.' });
  }
  const config = await agentConfig();
  if (!config) {
    return json(res, 503, { error: 'Agent Commander is disabled.' });
  }
  if (req.method === 'GET') {
    return json(res, 200, { ok: true, tools: config.tools });
  }
  if (
    req.method !== 'POST' ||
    !LINO_TYPES.includes(mediaType(req.headers['content-type']))
  ) {
    return json(res, 400, { error: 'Expected a Lino agent request.' });
  }
  const input = await readBody(req, { limit: 256 * 1024 });
  if (!validAgentInput(input, config)) {
    return json(res, 400, { error: 'Check the tool, model and prompt.' });
  }
  if (running) {
    return json(res, 409, { error: 'Another agent request is running.' });
  }
  running = true;
  try {
    const reply = await runWorkspaceAgent(config, input);
    if (reply) {
      return json(res, 200, { ok: true, reply });
    }
  } catch {
    // A timeout or process failure cannot tell us whether a provider
    // received the message. Never forward the child's output or retry it.
  } finally {
    running = false;
  }
  return json(res, 502, {
    error:
      'No confirmed reply. Check the local CLI and sign-in before retrying.',
  });
};
