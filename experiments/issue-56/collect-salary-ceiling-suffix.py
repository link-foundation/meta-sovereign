"""Verify exact before-and-after evidence for inclusive ceiling suffixes."""

import json
from pathlib import Path
import subprocess

from evidence_bundle import write_entries_archive


root = Path(__file__).resolve().parents[2]
prefix = 'ci-logs/issue56-salary-suffix-'
entries = {}


def preserve(name):
    entries[name] = (root / name).read_bytes()
    return entries[name]


failure = preserve(prefix + 'before.log').decode()
assert 'fail 2' in failure and "actual: 'USD 5000–8000 or less'" in failure
assert "expected: '6000 USD или ниже'" in failure
for runner, expected in {
    'node': ('pass 18', 'fail 0'),
    'deno': ('18 passed', '0 failed'),
    'bun': ('18 pass', '0 fail'),
    'bundle': ('js/src/web/app.min.js', 'Inclusive ceiling suffix matcher found'),
    'chromium': ('"suffixedIntervalHeld":true', '"suffixedCeiling":"ceiling"',
                 '"receipts":7', '"submissions":0', '[e2e-forms-reader] OK (chromium)'),
}.items():
    output = preserve(prefix + runner + '.log').decode()
    assert all(value in output for value in expected), runner

for phase, interval, ceiling in [('before', 'interval', 'fixed'), ('after', '', 'ceiling')]:
    result = json.loads(preserve(prefix + 'mcp-' + phase + '.log').splitlines()[-1])
    read, = result['reads']
    assert result['submissions'] == 0 and read['closed']
    assert read['events'] == ['input', 'change'] * (2 if phase == 'before' else 1)
    assert read['salaryOptions']['suffixedInterval'] == interval
    assert read['salaryOptions']['suffixedCeiling'] == ceiling
    assert read['salaryOptions']['owner'] == 'Keep my explanation'
    screenshot = f'docs/screenshots/issue-56-salary-ceiling-suffix/{phase}.png'
    assert preserve(screenshot).startswith(b'\x89PNG\r\n\x1a\n')

source = 'js/src/automation/salary-options.js'
entries['before/' + source] = subprocess.check_output(
    ['git', 'show', f'7266ff32:{source}'], cwd=root)
for name in [source, 'js/tests/salary-range-syntax.test.js',
             'js/tests/helpers/e2e-form-salary-options.mjs',
             'experiments/issue-56/salary-option-fixture.mjs',
             'experiments/issue-56/forms-reader-ui.mjs',
             'experiments/issue-56/salary-ceiling-suffix-before.mjs',
             'experiments/issue-56/salary-ceiling-suffix-mcp-code.mjs',
             'experiments/issue-56/evidence_bundle.py',
             f'experiments/issue-56/{Path(__file__).name}']:
    preserve(name)
write_entries_archive(
    root / 'docs/case-studies/issue-56/data/salary-ceiling-suffix.tar.gz', entries)
