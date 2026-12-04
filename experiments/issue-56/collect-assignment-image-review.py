"""Verify and archive the isolated PNG or JPEG review regression."""

import json
import sys

from evidence_bundle import bundle, changed_sources, evidence_context

photo = sys.argv[1:] == ['--photo']
if sys.argv[1:] and not photo:
    raise SystemExit('Usage: collect-assignment-image-review.py [--photo]')
kind = 'photo' if photo else 'image'
local = f'local-assignment-{kind}' + ('' if photo else '-review')
root, _, read = evidence_context(__file__, local)
parent = (
    'f0341eed8804ecfcdf9bd84271c8737b758497de' if photo
    else 'ff58a125955b9d6c24aa76427e5face4fcb8539b'
)
count = 33 if photo else 31
checks = {
    'before-node' if photo else 'before': ('fail 1', 'assignment-source-unreadable'),
    'before-chromium' if photo else 'browser-before': ('OK (chromium)',),
    'chromium': ('OK (chromium)',),
    'webkit': ('OK (webkit)',),
    'node': (f'pass {count}', 'fail 0'),
    'deno': (f'{count} passed | 0 failed',),
    'bun': (f'{count} pass', '0 fail'),
    'mcp': ('"disabledBeforeTranscription":true', '"requests":["sources","draft"]'),
}
for key, expected in checks.items():
    assert all(receipt in read(key) for receipt in expected), key
if photo:
    checks.update({
        'progressive': ('progressive, precision 8, 420x190', '"width":420,"height":190'),
        'source-group': ('verifyLinkedAssignmentSourceGraph', 'OK (chromium)'),
        'ci-contract': ('pass 1', 'fail 0'),
        'lint': ('0 errors',),
    })
    for key in ('progressive', 'source-group', 'ci-contract', 'lint'):
        assert all(receipt in read(key) for receipt in checks[key]), key

prefix = f'[assignment-{kind}] '
for engine in ('chromium', 'webkit'):
    receipt = next(line for line in read(engine).splitlines() if line.startswith(prefix))
    assert json.loads(receipt[len(prefix):]) == {
        'modelCalls': 1, 'refusals': 2, 'reads': 4, 'closed': True, 'submissions': 0,
    }

mcp = json.loads(read('mcp').splitlines()[1])
assert mcp['width'] == {'viewport': 390, 'content': 390} and not mcp['errors']
fixture = json.loads(read('mcp').strip().splitlines()[-1])
assert fixture == {
    'forms': [{'value': '', 'closed': True}], 'sources': [True, True],
    'modelCalls': 1, 'externalWrites': False, 'submissions': 0,
}

sources = [
    name for name in changed_sources(root, parent)
    if name.startswith(('js/', 'experiments/', 'docs/screenshots/'))
    and not name.endswith('.min.js')
]
bundle(
    root,
    [*sources, *(f'ci-logs/{local}-{key}.log' for key in checks)],
    f'docs/case-studies/issue-56/data/assignment-{kind}-review.tar.gz',
    {'parent': parent, 'sourceCount': len(sources), 'mcp': mcp, 'fixture': fixture},
    f'issue-56-assignment-{kind}-*.png',
    {f"js/src/assignments/{'source-image' if photo else 'source'}.js": parent},
)
