"""Verify and preserve the qualified salary range regression."""

import json
import subprocess
from pathlib import Path

from evidence_bundle import write_entries_archive


root = Path(__file__).resolve().parents[2]
prefix = 'ci-logs/issue56-salary-qualified-interval-'
entries = {}


def preserve(name):
    entries[name] = (root / name).read_bytes()
    return entries[name]


failure = preserve('ci-logs/issue56-salary-two-bound-before.log').decode()
assert 'fail 3' in failure and "actual: 'Under USD 5000–8000'" in failure

for tool, expected in {
    'node': ('pass 17', 'fail 0'),
    'deno': ('17 passed', '0 failed'),
    'bun': ('17 pass', '0 fail'),
    'bundle': ('Shared salary matcher bundled: true',),
    'chromium': ('"qualifiedIntervalHeld":true', '"localizedCeiling":"ceiling"',
                 '"receipts":6', '"submissions":0', '[e2e-forms-reader] OK (chromium)'),
}.items():
    output = preserve(prefix + tool + '.log').decode()
    assert all(value in output for value in expected), tool

for phase, interval, ceiling in [('before', 'interval', ''), ('after', '', 'ceiling')]:
    result = json.loads(preserve(prefix + 'mcp-' + phase + '.log').splitlines()[-1])
    read, = result['reads']
    assert result['submissions'] == 0 and read['closed']
    assert read['events'] == ['input', 'change']
    assert read['salaryOptions']['qualifiedInterval'] == interval
    assert read['salaryOptions']['localizedCeiling'] == ceiling
    assert read['salaryOptions']['owner'] == 'Keep my explanation'
    screenshot = f'docs/screenshots/issue-56-salary-qualified-interval/{phase}.png'
    assert preserve(screenshot).startswith(b'\x89PNG\r\n\x1a\n')

source = 'js/src/automation/salary-options.js'
entries['before/' + source] = subprocess.check_output(
    ['git', 'show', f'aa145e3d:{source}'], cwd=root)
for name in [source, 'js/tests/salary-range-syntax.test.js',
             'js/tests/helpers/e2e-form-salary-options.mjs',
             'experiments/issue-56/salary-option-fixture.mjs',
             'experiments/issue-56/forms-reader-ui.mjs',
             'experiments/issue-56/salary-qualified-interval-before.mjs',
             'experiments/issue-56/salary-qualified-interval-mcp-code.mjs',
             'experiments/issue-56/evidence_bundle.py',
             f'experiments/issue-56/{Path(__file__).name}']:
    preserve(name)
write_entries_archive(
    root / 'docs/case-studies/issue-56/data/salary-qualified-interval.tar.gz', entries)
