"""Replay the missing Cloud receipt or serve the previous Chat in a disposable fixture."""

from pathlib import Path
import os
import signal
import shutil
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[2]
parent = 'd6891b2ab4dea45ca1e95b8e846c69b49b294265'
paths = ['js/src/sources/whatsapp.js']
serve = '--serve' in sys.argv
if serve:
    paths.extend([
        'js/src/server/routes-automations.js',
        'js/src/automation/record-outcome.js',
        'js/src/web/app.min.js',
    ])
with tempfile.TemporaryDirectory(prefix='issue-56-whatsapp-parent-') as temporary:
    fixture_root = Path(temporary)
    for dirname in ('js/src', 'js/tests/helpers'):
        shutil.copytree(root / dirname, fixture_root / dirname, copy_function=os.link)
    fixture_dir = fixture_root / 'experiments/issue-56'
    fixture_dir.mkdir(parents=True)
    for name in (
        'question-api-links-fixture', 'question-api-links-server',
        'question-whatsapp-links-fixture', 'whatsapp-delivery-fixture',
        'whatsapp-signed-fixture', 'whatsapp-signed-server',
    ):
        shutil.copyfile(root / f'experiments/issue-56/{name}.mjs', fixture_dir / f'{name}.mjs')
    test = 'js/tests/whatsapp-delivery.test.js'
    shutil.copyfile(root / test, fixture_root / test)
    for name in ('node_modules', 'package.json', 'js/bin'):
        (fixture_root / name).symlink_to(root / name)
    for name in paths:
        (fixture_root / name).unlink()
        (fixture_root / name).write_bytes(subprocess.check_output(
            ['git', 'show', f'{parent}:{name}'], cwd=root,
        ))
    if serve:
        with subprocess.Popen([
            'node', '--max-old-space-size=384',
            'experiments/issue-56/whatsapp-signed-server.mjs',
            '--serve-whatsapp-signed', '--mock-delivery',
        ], cwd=fixture_root) as fixture:
            signal.signal(signal.SIGTERM, lambda *_: fixture.terminate())
            raise SystemExit(fixture.wait())
    result = subprocess.run([
        'node', '--max-old-space-size=384', '--test', '--test-concurrency=1',
        '--test-name-pattern=returns the native message ID|never fall back',
        test,
    ], cwd=fixture_root, capture_output=True, text=True, check=False)
    print(result.stdout, end='')
    print(result.stderr, end='')
    if result.returncode != 1 or not all(message in result.stdout for message in (
        'fail 2', 'msg:whatsapp:wamid.fixture-out', 'Missing expected rejection',
    )):
        raise SystemExit('Expected both Cloud send regressions on the published parent.')
