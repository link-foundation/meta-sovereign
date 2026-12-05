"""Preserve the exact parent and verified workplace-alias review evidence."""

import json
from pathlib import Path
import subprocess
import sys

from evidence_bundle import write_entries_archive

root = Path(__file__).resolve().parents[2]
external = Path(sys.argv[1])
parent = '76de0f63a554f9f78eeee72c3f30ac9642a0c024'
sources = [
    'js/src/jobs/application-alias-review.js',
    'js/src/jobs/cv-technology-lists.js',
    'js/tests/application-resume-comparison.test.js',
    'js/tests/helpers/e2e-application-resume-comparison.mjs',
    'experiments/issue-56/application-alias-review-browser.mjs',
    'experiments/issue-56/application-resume-comparison-fixture.mjs',
    'experiments/issue-56/application-resume-comparison-mcp-server.mjs',
    'experiments/issue-56/workplace-alias-parent.py',
    str(Path(__file__).relative_to(root)),
]
entries = {name: (root / name).read_bytes() for name in sources}
for name in sources[:2]:
    entries[f'published/{name}'] = subprocess.check_output(
        ['git', 'show', f'{parent}:{name}'], cwd=root,
    )
for name, markers in {
    'node-parent': ('fail 2', "Cannot read properties of null (reading 'change')"),
    'node': ('pass 35', 'fail 0'),
    'bun': ('35 pass', '0 fail'),
    'deno': ('35 passed', '0 failed'),
    'chromium-parent': ('published draft missing',),
    'chromium': ('owner Save verified after reload',),
    'webkit': ('owner Save verified after reload',),
    'mcp-server': ('"resourcesClosed":true', '"liveProvider":false'),
}.items():
    path = f'ci-logs/local-workplace-alias-{name}.log'
    entries[path] = (root / path).read_bytes()
    assert all(marker.encode() in entries[path] for marker in markers), path

stats = 'ci-logs/local-workplace-alias-mcp-stats.json'
entries[stats] = (root / stats).read_bytes()
proof = json.loads(entries[stats])
assert proof['closed'] and not proof['liveProvider'], proof
assert not any(proof[key] for key in ('clicks', 'nativeSaves', 'attached', 'errors')), proof
for name, markers in {
    'workplace-alias-mcp-result.log': ('PostgreSQL (Postgres)', '"overflow":false', '"external":[]'),
    'pinned-hh-cv-technologies.mjs': ('register(item.canonical)', 'const proposal of proposals'),
}.items():
    entries[name] = (external / name).read_bytes()
    assert all(marker.encode() in entries[name] for marker in markers), name

write_entries_archive(
    root / 'docs/case-studies/issue-56/data/application-workplace-alias.tar.gz',
    entries,
    len(sources) + 2,
)
