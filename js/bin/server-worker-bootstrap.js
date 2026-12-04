// Start the interpreter while the rolling host prepares its initial release.
// The private pipe selects the verified entry before any application code runs.
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';

const send = (message) => process.stdout.write(`${JSON.stringify(message)}\n`);
const reportLoad = (phase) =>
  send({
    type: 'log',
    entry: {
      level: 'debug',
      event: 'server_worker_operation',
      operation: 'load',
      phase,
    },
  });
const abandon = () => process.exit(0);
const input = createInterface({ input: process.stdin });
input.once('close', abandon);
input.once('line', async (line) => {
  input.off('close', abandon);
  input.close();
  process.stdin.once('end', abandon);
  let id;
  try {
    const message = JSON.parse(line);
    id = message.id;
    if (
      message.operation !== 'load' ||
      typeof message.body?.entry !== 'string'
    ) {
      throw new Error('expected a verified worker entry');
    }
    reportLoad('started');
    await import(pathToFileURL(message.body.entry).href);
    // The imported entry owns stdin before the host sends the init frame.
    reportLoad('finished');
    send({ type: 'response', id, result: null });
  } catch (error) {
    reportLoad('failed');
    send({
      type: 'response',
      id,
      error: {
        code: error.code ?? 'WORKER_LOAD_FAILED',
        message: error.message,
      },
    });
  } finally {
    process.stdin.off('end', abandon);
  }
});
send({ type: 'log', entry: { event: 'server_worker_bootstrap_ready' } });
