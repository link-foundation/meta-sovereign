"""Verify the bounded cold-copy reproduction and archive its source and logs."""
from evidence_bundle import bundle, evidence_context

root, logs, read = evidence_context(__file__, 'local-rolling-config-warm')
assert 'fail 1' in read('before') and '[rolling-cold-copy-fixture]' in read('before')
assert 'pass 1' in read('after') and '[rolling-cold-copy-fixture]' not in read('after')
assert 'pass 7' in read('node') and 'fail 0' in read('node')
assert '7 pass' in read('bun') and '0 fail' in read('bun')
assert '7 passed | 0 failed' in read('deno')
excerpt = logs / 'local-rolling-config-warm-hosted.log'
with (logs / 'hosted-f0341eed-144742733074.log').open() as job:
    lines = [f'{n}: {line}' for n, line in enumerate(job, 1) if 47020 <= n <= 47053]
assert 'configured host readiness after 10000 ms' in lines[1]
assert 'copy_progress 879/2341 after 9534 ms' in lines[15]
excerpt.write_text(''.join(lines))
bundle(root, [
    'js/tests/rolling-cli.test.js', 'js/tests/helpers/rolling-cli-readiness.mjs',
    'js/src/server/rolling-release.js',
    'experiments/issue-56/rolling-cold-copy-delay.mjs',
    'experiments/issue-56/collect-ci-rolling-config-warm.py',
    'docs/case-studies/issue-56/automation-defaults.md',
    *[str(log.relative_to(root)) for log in sorted(logs.glob('local-rolling-config-warm-*.log'))],
], 'docs/case-studies/issue-56/data/ci-rolling-config-warm.tar.gz', {
    'failing_ci_head': 'f0341eed8804ecfcdf9bd84271c8737b758497de',
    'failing_ci_job': 144742733074,
    'local_before': 'c309331a',
    'local_after_counts': {'node': 7, 'deno': 7, 'bun': 7},
    'production_source_changed': False,
    'test_deadlines_changed': False,
}, 'issue-56-no-screenshots/*.png', before={
    'js/tests/rolling-cli.test.js': 'c309331a',
})
