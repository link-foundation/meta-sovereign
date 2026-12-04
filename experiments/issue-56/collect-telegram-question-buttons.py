"""Preserve the finite Telegram question button regressions and phone review."""
from pathlib import Path
import re
import subprocess

from evidence_bundle import evidence_context, write_entries_archive


root, _, read = evidence_context(__file__, 'local-telegram-buttons')
expected = {
    'node-before': 'ℹ fail 6',
    'node-after': 'ℹ pass 16',
    'deno-after': '16 passed | 0 failed',
    'browser-before': '"requiresReview":false',
    'browser-after': '"requiresReview":true',
    'webkit-after': '"requiresReview":true',
    'mcp-server': '"sends":0,"liveProvider":false,"resourcesClosed":true',
}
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
paths += [f'ci-logs/local-telegram-buttons-{key}.log'
          for key in (*expected, 'eslint', 'secretlint')]
paths += [
    str(path.relative_to(root))
    for path in sorted(
        (root / 'docs/screenshots/issue-56-telegram-question-buttons').glob('*.png')
    )
]
entries = {path: (root / path).read_bytes() for path in paths}
previous_path = 'js/src/sources/message-text-links.js'
entries[f'before/{previous_path}'] = subprocess.check_output(
    ['git', 'show', f'cc22643a:{previous_path}'], cwd=root
)
write_entries_archive(
    root / 'docs/case-studies/issue-56/data/telegram-question-buttons.tar.gz',
    entries,
)
