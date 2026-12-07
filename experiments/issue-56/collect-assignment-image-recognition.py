"""Verify and archive the focused assignment recognition evidence."""

import json

from evidence_bundle import bundle, evidence_context

prefix = 'local-assignment-ocr'
root, _, read = evidence_context(__file__, prefix)
checks = {
    'service-before': ('undefined', 'offer a transcription suggestion'),
    'browser-before': ('assertion failed: recognition is available',),
    'node-final': ('pass 3', 'fail 0'),
    'runtime-bun': ('"type":"image/gif"', '"restarted":true'),
    'runtime-deno': ('"type":"image/gif"', '"restarted":true'),
    'browser-chromium': ('[assignment-image-ocr]', 'OK (chromium)'),
    'browser-webkit': ('[assignment-scan-ocr]', 'OK (webkit)'),
}
for name, fragments in checks.items():
    assert all(fragment in read(name) for fragment in fragments), name
mcp = json.loads(read('mcp'))
assert mcp['held'] and mcp['rendered'] and mcp['copied'] and not mcp['errors']
assert mcp['width'] == [390, 390]
fixture = json.loads(read('mcp-server'))
assert fixture['sources'] == [True, True, True] and fixture['modelCalls'] == 1
assert not fixture['externalWrites'] and not fixture['submissions']
bundle(root, [
    'js/src/assignments/source.js',
    'js/src/assignments/source-image-recognition.js',
    'js/src/assignments/source-image-recognition-worker.js',
    'js/tests/assignment-image-source.test.js',
    'js/tests/helpers/e2e-assignment-image.mjs',
    'experiments/issue-56/verify-assignment-image-recognition.mjs',
    *[f'ci-logs/{prefix}-{name}.log' for name in (
        *checks, 'mcp', 'mcp-console', 'mcp-server', 'build-web-final',
        'format-final', 'lint-final', 'secretlint-final',
    )],
], 'docs/case-studies/issue-56/data/assignment-image-recognition.tar.gz', {
    'parent': '3f4604fc', 'viewport': 390, 'submitted_forms': 0,
    'external_writes': 0,
}, 'issue-56-assignment-*-ocr-suggestion.png')
