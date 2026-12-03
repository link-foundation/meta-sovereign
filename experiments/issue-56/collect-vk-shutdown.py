"""Verify and archive the hosted pull-service shutdown investigation."""
import re

from evidence_bundle import bundle, evidence_context, evidence_logs


prefix = 'vk-shutdown'
root, logs, read = evidence_context(__file__, prefix)
hosted_name = 'ci-logs/hosted-cb0394c3-144633922869.log'
hosted = (root / hosted_name).read_text().splitlines()
pending = set()
for line in hosted[10518:10618]:
    entry = re.search(r'stop_(pending|settled) (\S+)', line)
    if entry:
        action, name = entry.groups()
        (pending.add if action == 'pending' else pending.discard)(name)
assert pending == {'pulls', 'jobs'}
assert 'http_closed after 7 ms' in hosted[10616]
assert 'stop_settled pulls after 13197 ms' in hosted[10697]
assert 'experience review checks each decision' in hosted[22324]
assert 'test timed out after 15000ms' in hosted[22325]
assert 'fail 2' in read('parent-node') and '30000' in read('parent-node')
assert 'pass 32' in read('node') and 'fail 0' in read('node')
assert '32 passed | 0 failed' in read('deno')
assert '32 pass' in read('bun') and '0 fail' in read('bun')
for runtime in ('node', 'deno', 'bun'):
    assert 'stop_settled vkInbox' in read(runtime)
    assert 'stop_settled pullRunner' in read(runtime)
assert not read('lint').strip()

parent = '0cea1f70628e8db04fea625f95412acc68f1b12a'
sources = [
    'js/src/sources/vk-longpoll.js',
    'js/src/server/routes-pull.js',
    'js/tests/vk-longpoll-shutdown.test.js',
    'js/tests/vk-sync.test.js',
    'js/tests/cv-experience-review.test.js',
    'experiments/issue-56/collect-vk-shutdown.py',
    'docs/case-studies/issue-56/ci-vk-poll-shutdown.md',
    hosted_name,
]
bundle(root, sources + evidence_logs(root, prefix),
       'docs/case-studies/issue-56/data/ci-vk-poll-shutdown.tar.gz',
       dict(parent=parent, hostedHead='cb0394c38728c39b85d338df169fba8a094b1cbd',
            hostedRun=47211293056, hostedJob=144633922869,
            pendingJobs=sorted(pending), originalPullWaitMs=13197,
            parentFailures=2, focusedChecksPerRuntime=32,
            acceptedInventoryRows=[]), 'issue-56-vk-shutdown/*.png',
       before={name: parent for name in sources[:2]})
