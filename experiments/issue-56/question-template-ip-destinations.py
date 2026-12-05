"""Compare reviewed IP destinations with the exact preceding production scanner."""
from pathlib import Path
import os
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
SCANNER = Path('js/src/message-links.js')
WEB_BUNDLE = Path('js/src/web/app.min.js')
PARENT = '14586d90'


def run():
    before = '--before' in sys.argv
    bare = '--bare' in sys.argv
    native = '--native' in sys.argv
    probe = '--probe' in sys.argv
    parent = '16056e0a' if bare else PARENT
    sources = [SCANNER, WEB_BUNDLE] if native else [SCANNER]
    saved = {}
    try:
        if before:
            for source in sources:
                path = ROOT / source
                saved[path] = path.read_bytes()
                path.write_bytes(subprocess.check_output(
                    ['git', 'show', f'{parent}:{source}'], cwd=ROOT))
        if probe:
            command = ['experiments/issue-56/question-template-ip-destination-probe.mjs']
            if bare:
                command.append('--bare')
        elif native:
            command = ['experiments/issue-56/question-template-ipv6-browser.mjs']
            if bare:
                command.append('--bare')
            if before:
                command.append('--before')
        else:
            command = ['--test', '--test-concurrency=1',
                       'js/tests/question-template-links.test.js',
                       'js/tests/question-template-workflows.test.js']
        result = subprocess.run(['node', '--max-old-space-size=384', *command],
                                cwd=ROOT, env={**os.environ, 'RUN_BROWSER_E2E': '1'},
                                check=False)
        expected = 1 if before and not native and not probe else 0
        if result.returncode != expected:
            raise SystemExit(f'Expected exit {expected}, got {result.returncode}')
    finally:
        for path, content in saved.items():
            path.write_bytes(content)


if __name__ == '__main__':
    run()
