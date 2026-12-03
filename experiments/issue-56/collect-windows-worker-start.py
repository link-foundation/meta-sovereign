"""Archive the exact Windows Deno failure and the finite startup regressions."""

import json
import subprocess
from pathlib import Path

from evidence_bundle import write_entries_archive

root = Path(__file__).resolve().parents[2]
head = 'afb0cff187fc7e97cc5dc47ff18337b2f134ac51'
failed = 'b32edc48231619ef117dd4bd151b73a91985b4b2'
log = 'ci-logs/hosted-b32edc48-144659048879.log'
entries = {log: (root / log).read_bytes()}
for proof in (b'10389', b'ENOENT', b'2795 passed (57 steps) | 1 failed'):
    assert proof in entries[log], proof
for runtime, fragment in [
    ('parent', 'fail 2'),
    ('node', 'pass 13'),
    ('deno', '14 passed'),
    ('bun', '13 pass'),
    ('cli-node', 'pass 1'),
]:
    name = f'ci-logs/local-windows-worker-{runtime}.log'
    entries[name] = (root / name).read_bytes()
    assert fragment.encode() in entries[name], name

sources = subprocess.check_output(
    ['git', 'diff', '--name-only', f'{head}^', head], cwd=root,
).decode().splitlines()
for name in sources:
    entries[name] = subprocess.check_output(['git', 'show', f'{head}:{name}'], cwd=root)
entries[str(Path(__file__).relative_to(root))] = Path(__file__).read_bytes()
entries['metadata.json'] = (json.dumps({
    'failedSource': failed,
    'correctedSource': head,
    'run': 47217546834,
    'job': 144659048879,
}, indent=2) + '\n').encode()
write_entries_archive(root / 'docs/case-studies/issue-56/data/ci-windows-worker-start.tar.gz', entries, len(sources) + 1)
