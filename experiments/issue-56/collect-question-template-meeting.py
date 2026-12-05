"""Preserve the localized meeting regression and browser review receipts."""
import json
from hashlib import sha256

from evidence_bundle import bundle, evidence_context


root, _, read = evidence_context(__file__, 'issue56-template-meeting')
parent = '52b027e777ed163cfca7a23c0f12bd2b0a65b1a0'
matcher = 'js/src/automation/question-action-intent.js'
assert 'fail 5' in read('before') and "actual: 'template'" in read('before')
assert 'pass 44' in read('after') and 'fail 0' in read('after')
assert '44 passed | 0 failed' in read('deno')
assert '44 pass' in read('bun') and '0 fail' in read('bun')
assert '"meetingRequiresReview":false' in read('browser-before')
assert '"meetingRequiresReview":true' in read('browser-after')
for phase in ('before', 'after'):
    assert '"pageErrors":[]' in read(f'browser-{phase}')
    assert '"nativeSends":0' in read(f'browser-{phase}')
mcp = json.loads(read('mcp').splitlines()[1])
assert mcp['draft'] == '' and mcp['sendDisabled'] and not mcp['overflow']
assert not mcp['exceptions'] and not mcp['liveProvider']
assert json.loads(read('mcp-server').splitlines()[-1]) == dict(
    resourcesClosed=True, stats=dict(clicks=0, textSends=0, draft=''),
    liveProvider=False)
assert not read('lint-exact').strip()

sources = [
    matcher,
    'experiments/issue-56/collect-question-template-meeting.py',
    'experiments/issue-56/question-template-boundary-mcp.mjs',
    'experiments/issue-56/question-template-fixture.mjs',
    'experiments/issue-56/question-template-request-browser.mjs',
    'experiments/issue-56/question-templates-mcp-server.mjs',
    'js/tests/e2e-question-templates-browser.mjs',
    'js/tests/helpers/e2e-question-templates.mjs',
    'js/tests/question-notices.test.js',
    'js/tests/question-template-links.test.js',
    'js/tests/question-template-workflows.test.js',
]
logs = [
    'before', 'after', 'deno', 'bun', 'browser-before', 'browser-after',
    'mcp', 'mcp-server', 'lint-exact', 'format', 'build',
]
bundle(root, [*sources, *(f'ci-logs/issue56-template-meeting-{log}.log' for log in logs)],
       'docs/case-studies/issue-56/data/question-template-meeting.tar.gz',
       dict(parent=parent, criterion='QA04', criterionComplete=False,
            nodeChecks=44, denoChecks=44, bunChecks=44, nativeSends=0,
            liveProvider=False,
            webBundleSha256=sha256((root / 'js/src/web/app.min.js').read_bytes()).hexdigest()),
       'issue-56-template-meeting/*.png', before={matcher: parent})
