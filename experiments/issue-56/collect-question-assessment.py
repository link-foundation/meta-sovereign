"""Preserve the saved-rule regression, native review and closed fixture receipts."""
from hashlib import sha256
import json
import subprocess

from evidence_bundle import evidence_context, write_entries_archive


root, _, read = evidence_context(__file__, 'question-assessment')
parent = 'ad4ec2969cd63be1f8bf42db05cb564ad25c7674'
intent = 'js/src/automation/question-action-intent.js'
assert 'fail 3' in read('before-node') and "actual: 'template'" in read('before-node')
assert 'pass 71' in read('after-node') and 'fail 0' in read('after-node')
assert '71 passed | 0 failed' in read('after-deno')
for name, review in [('before-browser-seeded', 'false'), ('after-browser', 'true')]:
    output = read(name)
    assert f'"assessmentRequiresReview":{review}' in output
    assert '"nativeSends":0' in output and '"pageErrors":[]' in output
mcp = read('mcp')
inspection = json.loads(mcp.splitlines()[1])
assert inspection['draft'] == '' and inspection['sendDisabled']
assert not inspection['overflow'] and not inspection['exceptions']
assert not inspection['liveProvider'] and mcp.count('[POST]') == 2
assert '/answers/save => [200]' in mcp and '/browser/inspect => [200]' in mcp
assert json.loads(read('mcp-server').splitlines()[-1]) == dict(
    resourcesClosed=True, stats=dict(clicks=0, textSends=0, draft=''), liveProvider=False)
assert not read('lint').strip() and not read('secrets').strip()

sources = [
    intent, 'js/src/automation/question-match.js',
    'js/src/automation/question-notice-intent.js', 'js/src/automation/question-notices.js',
    'js/tests/question-template-workflows.test.js', 'js/tests/question-template-links.test.js',
    'js/tests/question-notices.test.js', 'js/tests/question-notice-policy.test.js',
    'js/tests/e2e-question-templates-browser.mjs', 'js/tests/helpers/e2e-question-templates.mjs',
    'experiments/issue-56/collect-question-assessment.py',
    'experiments/issue-56/evidence_bundle.py',
    'experiments/issue-56/question-template-fixture.mjs',
    'experiments/issue-56/question-template-request-browser.mjs',
    'experiments/issue-56/question-template-boundary-mcp.mjs',
    'experiments/issue-56/question-templates-mcp-server.mjs',
]
entries = {name: (root / name).read_bytes() for name in sources}
entries['before/' + intent] = subprocess.check_output(
    ['git', 'show', f'{parent}:{intent}'], cwd=root)
for name in ('before-node', 'before-browser', 'before-browser-seeded', 'after-node',
             'after-deno', 'after-browser', 'mcp', 'mcp-server', 'lint', 'secrets',
             'format-check', 'web-build'):
    entries[f'ci-logs/question-assessment-{name}.log'] = read(name).encode()
screens = sorted((root / 'docs/screenshots/issue-56-template-assessment').glob('*.png'))
assert len(screens) == 4
entries['metadata.json'] = (json.dumps(dict(
    parent=parent, criterion='QA04', criterionComplete=False, hostedChecksPending=True,
    nodeChecks=71, denoChecks=71, nativeSends=0, liveProvider=False,
    webBundleSha256=sha256((root / 'js/src/web/app.min.js').read_bytes()).hexdigest(),
    screenshots={item.name: sha256(item.read_bytes()).hexdigest() for item in screens},
), indent=2) + '\n').encode()
write_entries_archive(root / 'docs/case-studies/issue-56/data/question-template-assessment.tar.gz',
                      entries, len(sources))
