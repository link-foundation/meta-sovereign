"""Verify and archive the isolated PNG review regression."""

import json

from evidence_bundle import bundle, changed_sources, evidence_context

root, _, read = evidence_context(__file__, 'local-assignment-image-review')
parent = 'ff58a125955b9d6c24aa76427e5face4fcb8539b'
checks = {
    'before': ('fail 1', 'assignment-source-unreadable'),
    'browser-before': ('OK (chromium)',),
    'chromium': ('OK (chromium)',),
    'webkit': ('OK (webkit)',),
    'node': ('pass 31', 'fail 0'),
    'deno': ('31 passed | 0 failed',),
    'bun': ('31 pass', '0 fail'),
    'mcp': ('"disabledBeforeTranscription":true', '"requests":["sources","draft"]'),
}
for key, expected in checks.items():
    assert all(receipt in read(key) for receipt in expected), key

prefix = '[assignment-image] '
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
    [*sources, *(f'ci-logs/local-assignment-image-review-{key}.log' for key in checks)],
    'docs/case-studies/issue-56/data/assignment-image-review.tar.gz',
    {'parent': parent, 'sourceCount': len(sources), 'mcp': mcp, 'fixture': fixture},
    'issue-56-assignment-image-*.png',
    {'js/src/assignments/source.js': parent},
)
