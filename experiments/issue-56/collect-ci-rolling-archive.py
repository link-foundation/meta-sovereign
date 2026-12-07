"""Preserve the exact Windows failure and verify the finite local replay."""
import hashlib

from evidence_bundle import bundle, evidence_context, evidence_logs

root, logs, read = evidence_context(__file__, 'local-rolling-archive')
assert 'fail 1' in read('before') and 'Error: CLI host did not start' in read('before')
assert 'pass 1' in read('after') and 'fail 0' in read('after')
assert 'pass 7' in read('node') and 'fail 0' in read('node')
assert '7 passed | 0 failed' in read('deno')
assert '7 pass' in read('bun') and '0 fail' in read('bun')
job = logs / 'hosted-bfe7756a-144763931365.log'
with job.open() as stream:
    lines = [f'{n}: {line}' for n, line in enumerate(stream, 1)
             if 14402 <= n <= 14404 or 25194 <= n <= 25208]
assert 'configured host ready after' in lines[0]
assert any('rolling-cli.test.js:294:23' in line for line in lines)
assert any('connect ENOENT' in line for line in lines)
(logs / 'local-rolling-archive-hosted.log').write_text(''.join(lines))
source = 'js/tests/rolling-cli.test.js'
bundle(root, [
    source,
    'js/tests/helpers/rolling-cli-readiness.mjs',
    'js/src/server/rolling-release.js',
    'experiments/issue-56/rolling-cold-copy-delay.mjs',
    'experiments/issue-56/collect-ci-rolling-archive.py',
    'docs/case-studies/issue-56/automation-defaults.md',
    *evidence_logs(root, 'local-rolling-archive'),
], 'docs/case-studies/issue-56/data/ci-rolling-archive.tar.gz', {
    'hosted_head': 'bfe7756a2da0daf6ebc092ec5201394ab33ee29a',
    'hosted_job': 144763931365,
    'hosted_log_sha256': hashlib.sha256(job.read_bytes()).hexdigest(),
    'focused_counts': {'node': 7, 'deno': 7, 'bun': 7},
    'production_source_changed': False,
    'deadlines_changed': False,
}, 'issue-56-no-screenshots/*.png', before={source: 'bfe7756a'})
