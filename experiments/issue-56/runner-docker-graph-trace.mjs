import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { performance } from 'node:perf_hooks';

const exec = promisify(execFile);

/** Collect timings for each read-only Docker probe owned by this fixture. */
export const traceDockerGraph = (run, report = console.log) => {
  let probe = 0;
  return async (target, argv, options) => {
    if (
      argv[0] !== 'docker' ||
      argv[1] !== 'run' ||
      !argv.includes('--network=none') ||
      !argv.includes('--eval')
    ) {
      return run(target, argv, options);
    }

    const number = ++probe;
    const label = `meta-sovereign.fixture.graph=${process.pid}-${number}`;
    const tagged = [...argv.slice(0, 3), '--label', label, ...argv.slice(3)];
    const since = new Date();
    const started = performance.now();
    const result = await run(target, tagged, options);
    const elapsedMs = Math.round(performance.now() - started);
    const until = new Date();
    const trace = { probe: number, elapsedMs, result: result.code };
    try {
      // The loopback SSH fixture and this reader share one Docker daemon.
      const { stdout } = await exec(
        'docker',
        [
          'events',
          '--since',
          since.toISOString(),
          '--until',
          until.toISOString(),
          '--filter',
          `label=${label}`,
          '--filter',
          'type=container',
          '--format',
          '{{.TimeNano}} {{.Action}}',
        ],
        { maxBuffer: 8 * 1024 }
      );
      trace.events = stdout
        .trim()
        .split('\n')
        .filter(Boolean)
        .map((line) => {
          const [timestamp, action] = line.split(' ');
          return {
            action,
            ms: Number(BigInt(timestamp) / 1000000n) - since.getTime(),
          };
        });
    } catch (error) {
      trace.eventsError = error.code ?? error.name;
    }
    report(JSON.stringify({ runnerDockerGraph: trace }));
    return result;
  };
};
