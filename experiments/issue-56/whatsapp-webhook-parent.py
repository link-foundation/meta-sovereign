"""Replay signed route regressions against the published JavaScript server."""

from pathlib import Path
import subprocess

root = Path(__file__).resolve().parents[2]
parent = 'afb0cff187fc7e97cc5dc47ff18337b2f134ac51'
paths = ['js/src/server/index.js', 'js/src/server/routes-whatsapp.js']
working = {name: (root / name).read_bytes() for name in paths}
try:
    for name in paths:
        (root / name).write_bytes(subprocess.check_output(
            ['git', 'show', f'{parent}:{name}'], cwd=root,
        ))
    result = subprocess.run(
        ['node', '--max-old-space-size=384', '--test', '--test-concurrency=1',
         '--test-name-pattern=echoes the exact challenge|saves exact raw UTF-8 once',
         'js/tests/whatsapp-webhook.test.js'],
        cwd=root, capture_output=True, text=True, check=False,
    )
    print(result.stdout, end='')
    print(result.stderr, end='')
    if result.returncode != 1 or 'fail 2' not in result.stdout or not all(status in result.stdout for status in ('404 !== 200', '406 !== 200')):
        raise SystemExit('Expected both route regressions on the published parent.')
finally:
    for name, source in working.items():
        (root / name).write_bytes(source)
