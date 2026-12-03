"""Replay the regression with only the published pre-fix modules."""

import pathlib
import subprocess

root = pathlib.Path(__file__).resolve().parents[2]
parent = '4a78be3adbee1b7927376a01b254cfd167e6b59c'
modules = [
    'js/src/cli/commands.js',
    'js/src/sources/whatsapp.js',
    'js/src/sources/whatsapp-file.js',
    'js/src/server/routes-archive-upload.js',
]
saved = {name: (root / name).read_bytes() for name in modules}
try:
    for name in modules:
        (root / name).write_bytes(subprocess.check_output(
            ['git', 'show', f'{parent}:{name}'], cwd=root
        ))
    result = subprocess.run(
        ['node', '--max-old-space-size=384', '--test', '--test-concurrency=1',
         'js/tests/whatsapp-cloud-import.test.js'],
        cwd=root,
        check=False,
    )
    if result.returncode != 1:
        raise SystemExit('The published parent must fail the Cloud import regressions.')
finally:
    for name, content in saved.items():
        (root / name).write_bytes(content)
