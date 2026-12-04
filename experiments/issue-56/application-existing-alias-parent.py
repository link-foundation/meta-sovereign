"""Show the actual parent About proposal through the same browser fixture."""

import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[2]
screenshots = Path(sys.argv[1]).resolve()
parent = 'fd1570e544264cc07c7df191a0a239a8210fbefd'
relative = 'js/src/jobs/application-alias-review.js'

with tempfile.TemporaryDirectory(prefix='issue-56-existing-alias-') as name:
    fixture = Path(name)
    for dirname in ('js/src', 'js/tests/helpers', 'experiments/issue-56'):
        shutil.copytree(root / dirname, fixture / dirname, copy_function=os.link)
    for path in ('node_modules', 'package.json', 'js/bin'):
        (fixture / path).symlink_to(root / path)
    source = fixture / relative
    source.unlink()
    source.write_bytes(subprocess.check_output(
        ['git', 'show', f'{parent}:{relative}'], cwd=root))
    subprocess.run([
        'node', 'experiments/issue-56/application-existing-alias-browser.mjs',
        str(screenshots), '--before',
    ], cwd=fixture, check=True)
