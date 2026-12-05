"""Verify exact-parent and corrected salary boundary evidence."""

import json
import subprocess
from pathlib import Path

from evidence_bundle import write_entries_archive


root = Path(__file__).resolve().parents[2]
prefix = 'ci-logs/issue56-salary-no-more-'
entries = {}


def preserve(name):
    entries[name] = (root / name).read_bytes()
    return entries[name]


checks = {
    'exact-parent': ('fail 1', "actual: 'No more than USD 5000'",
                     "expected: 'No less than USD 6000'"),
    'node': ('pass 15', 'fail 0'),
    'deno': ('15 passed', '0 failed'),
    'bun': ('15 pass', '0 fail'),
    'chromium': ('"qualifiedBound":"floor"', '"receipts":5', '"submissions":0',
                 '[e2e-forms-reader] OK (chromium)'),
}
for key, expected in checks.items():
    log = preserve(prefix + key + '.log').decode()
    assert all(value in log for value in expected), key

for phase, label, value in [('before', 'before-retry', 'cap'),
                            ('after', 'after', 'floor')]:
    result = json.loads(preserve(prefix + 'mcp-' + label + '.log').splitlines()[-1])
    read, = result['reads']
    assert result['submissions'] == 0 and read['closed']
    assert read['events'] == ['input', 'change']
    assert read['salaryOptions']['qualifiedBound'] == value
    assert read['salaryOptions']['owner'] == 'Keep my explanation'
    assert preserve(f'docs/screenshots/issue-56-salary-qualified-bounds/{phase}.png').startswith(
        b'\x89PNG\r\n\x1a\n')

source = 'js/src/automation/salary-options.js'
parent = '218fd605'
entries['before/' + source] = subprocess.check_output(
    ['git', 'show', f'{parent}:{source}'], cwd=root)
for name in [source, 'js/tests/salary-range-syntax.test.js',
             'js/tests/helpers/e2e-form-salary-options.mjs',
             'experiments/issue-56/salary-option-fixture.mjs',
             'experiments/issue-56/forms-reader-ui.mjs',
             'experiments/issue-56/salary-qualified-bounds-before.mjs',
             'experiments/issue-56/salary-qualified-bounds-mcp-code.mjs',
             'experiments/issue-56/evidence_bundle.py',
             f'experiments/issue-56/{Path(__file__).name}']:
    preserve(name)
write_entries_archive(
    root / 'docs/case-studies/issue-56/data/salary-qualified-bounds.tar.gz', entries)
