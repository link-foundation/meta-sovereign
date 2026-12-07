"""Preserve the finite Telegram question destination regressions and phone review."""
import json
import re
import subprocess
import sys

from evidence_bundle import evidence_context, write_entries_archive


desktop = '--desktop-rich' in sys.argv
rich = desktop or '--rich' in sys.argv
if desktop:
    prefix, screenshots, parent = ('local-telegram-desktop-rich',
        'telegram-desktop-rich-questions', '61fff592')
    failed, passed = 4, 25
else:
    prefix = 'local-telegram-rich' if rich else 'local-telegram-buttons'
    screenshots = 'telegram-rich-questions' if rich else 'telegram-question-buttons'
    parent = '84fd7500' if rich else 'cc22643a'
    failed, passed = (3, 21) if rich else (6, 16)
root, _, read = evidence_context(__file__, prefix)
expected = {
    'node-before': f'ℹ fail {failed}',
    'node-after': f'ℹ pass {passed}',
    'deno-after': f'{passed} passed | 0 failed',
    'browser-before': '"requiresReview":false',
    'browser-after': '"requiresReview":true',
    'webkit-after': '"requiresReview":true',
    'mcp-server': '"sends":0,"liveProvider":false,"resourcesClosed":true',
}
if desktop:
    expected.update({
        'archive-before': 'ℹ fail 1',
        'archive-node': 'ℹ pass 2',
        'archive-deno': '2 passed | 0 failed',
        'profile-before': '9007199254740992',
    })
for key, value in expected.items():
    assert value in read(key), key
for key in ('browser-before', 'browser-after', 'webkit-after'):
    assert '"sends":0,"resourcesClosedOnExit":true' in read(key), key
assert not read('secretlint').strip()
assert not re.search(r'\b[1-9]\d* errors?\b', read('eslint'))

paths = [
    'js/src/sources/message-text-links.js',
    'js/src/sources/telegram-button-targets.js',
    'js/tests/question-telegram-buttons.test.js',
    'js/tests/helpers/e2e-question-api-links.mjs',
    'js/tests/e2e-question-templates-browser.mjs',
    'experiments/issue-56/question-telegram-buttons-fixture.mjs',
    'experiments/issue-56/question-api-links-server.mjs',
    'experiments/issue-56/telegram-question-buttons-browser.mjs',
    'experiments/issue-56/collect-telegram-question-buttons.py',
]
if rich:
    receipt = f'ci-logs/{prefix}-mcp-receipt.json'
    assessment = json.loads((root / receipt).read_text())
    assert assessment['status'] == 200 and assessment['clickable'] == 0
    assert not assessment['errors']
    if desktop:
        assert assessment['widths'] == [390, 390]
        assert assessment['target'] == 'https://example.test/assignment?revision=One#Review'
    else:
        assert assessment['preview'] and assessment['sizes'] == [390, 390]
        assert not assessment['sends'] and len(assessment['destinations']) == 1
    paths += [
        'js/src/sources/telegram-rich-targets.js',
        'js/tests/question-telegram-rich-links.test.js',
        'experiments/issue-56/question-telegram-rich-fixture.mjs',
        receipt,
    ]
if desktop:
    paths += [
        'js/src/sources/telegram.js',
        'js/src/sources/telegram-desktop-rich.js',
        'js/tests/archive-upload.test.js',
        f'ci-logs/{prefix}-build.log',
        f'ci-logs/{prefix}-prettier.log',
    ]
paths += [f'ci-logs/{prefix}-{key}.log'
          for key in (*expected, 'eslint', 'secretlint')]
paths += [
    str(path.relative_to(root))
    for path in sorted(
        (root / f'docs/screenshots/issue-56-{screenshots}').glob('*.png')
    )
]
entries = {path: (root / path).read_bytes() for path in paths}
previous_paths = ['js/src/sources/message-text-links.js']
if desktop:
    previous_paths.append('js/src/sources/telegram.js')
for path in previous_paths:
    entries[f'before/{path}'] = subprocess.check_output(
        ['git', 'show', f'{parent}:{path}'], cwd=root
    )
write_entries_archive(
    root / f'docs/case-studies/issue-56/data/{screenshots}.tar.gz',
    entries,
)
