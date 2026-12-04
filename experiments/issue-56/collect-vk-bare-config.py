"""Verify and retain the literal Lino regression and supporting source."""

from pathlib import Path
import subprocess
from evidence_bundle import write_entries_archive

root = Path(__file__).resolve().parents[2]
parent = '8830e9708ecc00151943777a4667be8a2602b896'
production = [
    'js/src/cli/automation-configuration-lino.js',
    'js/src/cli/readable-configuration.js',
    'js/src/cli/startup-configuration.js',
]
sources = [
    *production,
    'js/tests/automation-defaults.test.js',
    str(Path(__file__).relative_to(root)),
]
entries = {name: (root / name).read_bytes() for name in sources}
for source in production[1:]:
    entries[f'parent/{source}'] = subprocess.check_output(
        ['git', 'show', f'{parent}:{source}'], cwd=root,
    )
for name, markers in {
    'before': ('Invalid local application configuration.', 'fail 1'),
    'node': ('pass 38', 'fail 0'),
    'deno': ('37 passed', '0 failed', '1 ignored'),
    'bun': ('37 pass', '0 fail', '1 skip'),
    'format': ('All matched files use Prettier code style!',),
    'eslint': (),
}.items():
    path = f'ci-logs/vk-bare-config-{name}.log'
    entries[path] = (root / path).read_bytes()
    assert all(marker.encode() in entries[path] for marker in markers), path
    if not markers:
        assert not entries[path].strip(), path

write_entries_archive(
    root / 'docs/case-studies/issue-56/data/vk-bare-config.tar.gz',
    entries, len(sources) + len(production) - 1,
)
