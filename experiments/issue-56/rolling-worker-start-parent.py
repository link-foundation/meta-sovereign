"""Replay the two startup regressions against the published rolling host."""

import pathlib
import subprocess

root = pathlib.Path(__file__).resolve().parents[2]
parent = 'f43031097d13183c61fb7ae631a22e8c9fe2872d'
host = 'js/src/server/rolling-host.js'
working = (root / host).read_bytes()
try:
    (root / host).write_bytes(subprocess.check_output(
        ['git', 'show', f'{parent}:{host}'], cwd=root
    ))
    result = subprocess.run(
        ['node', '--max-old-space-size=384', '--test', '--test-concurrency=1',
         '--test-name-pattern=interpreter', 'js/tests/rolling-start-preparation.test.js'],
        cwd=root,
        capture_output=True,
        text=True,
        check=False,
    )
    print(result.stdout, end='')
    print(result.stderr, end='')
    if result.returncode != 1 or 'fail 2' not in result.stdout:
        raise SystemExit('Expected both startup regressions on the published host.')
finally:
    (root / host).write_bytes(working)
