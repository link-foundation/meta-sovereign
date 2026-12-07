"""Run the workplace-only alias regression against the published parent."""

import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[2]
parent = '76de0f63a554f9f78eeee72c3f30ac9642a0c024'
test = 'js/tests/application-resume-comparison.test.js'
pattern = 'verified workplace evidence|localized technology list|unclassified About'

with tempfile.TemporaryDirectory(prefix='issue-56-workplace-alias-') as temporary:
    fixture = Path(temporary)
    for dirname in ('js/src', 'js/tests/helpers', 'experiments/issue-56'):
        shutil.copytree(root / dirname, fixture / dirname, copy_function=os.link)
    shutil.copyfile(root / test, fixture / test)
    for name in ('node_modules', 'package.json', 'js/bin'):
        (fixture / name).symlink_to(root / name)
    for name in ('application-alias-review.js', 'cv-technology-lists.js'):
        relative = f'js/src/jobs/{name}'
        path = fixture / relative
        path.unlink()
        path.write_bytes(subprocess.check_output(['git', 'show', f'{parent}:{relative}'], cwd=root))
    if len(sys.argv) > 1:
        raise SystemExit(subprocess.call([
            'node', '--max-old-space-size=384',
            'experiments/issue-56/application-alias-review-browser.mjs',
            str(Path(sys.argv[1]).resolve()), '--workplace-alias', '--before',
        ], cwd=fixture))
    result = subprocess.run([
        'node', '--max-old-space-size=384', '--test', '--test-concurrency=1',
        f'--test-name-pattern={pattern}', test,
    ], cwd=fixture, capture_output=True, text=True, check=False)
    print(result.stdout, end='')
    print(result.stderr, end='')
    if result.returncode != 1 or result.stdout.count("Cannot read properties of null (reading 'change')") != 2:
        raise SystemExit('Expected both actionable workplace alias reviews to be missing on the published parent.')
