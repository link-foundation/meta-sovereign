"""Verify and archive the background pull admission regressions."""
from evidence_bundle import bundle, evidence_context, evidence_logs


prefix = 'pull-schedule'
root, _, read = evidence_context(__file__, prefix)
assert 'fail 2' in read('parent-node') and 'pass 0' in read('parent-node')
assert 'pass 10' in read('node') and 'fail 0' in read('node')
assert '10 passed | 0 failed' in read('deno')
assert '10 pass' in read('bun') and '0 fail' in read('bun')
assert not read('lint').strip()

parent = '0cea1f70628e8db04fea625f95412acc68f1b12a'
sources = [
    'js/src/sources/pull-runner.js',
    'js/tests/pull-routes.test.js',
    'experiments/issue-56/collect-pull-schedule.py',
    'docs/case-studies/issue-56/ci-vk-poll-shutdown.md',
]
bundle(root, sources + evidence_logs(root, prefix),
       'docs/case-studies/issue-56/data/ci-pull-schedule-admission.tar.gz',
       dict(parent=parent, parentFailures=2, focusedChecksPerRuntime=10,
            acceptedInventoryRows=[]), 'issue-56-pull-schedule/*.png',
       before={name: parent for name in sources[:2]})
