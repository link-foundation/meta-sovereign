"""Preserve the Docker graph timeout and the traced hosted replay."""

import json
from pathlib import Path

from evidence_bundle import write_entries_archive

root = Path(__file__).resolve().parents[2]
sources = (
    '.github/workflows/release.yml',
    'experiments/issue-56/runner-docker-hosted.mjs',
    'experiments/issue-56/runner-docker-graph-trace.mjs',
    'js/src/server/runner-docker.js',
    'js/src/server/runner-transport.js',
    'js/src/server/runner-tools/check-application.mjs',
    str(Path(__file__).relative_to(root)),
)
entries = {source: (root / source).read_bytes() for source in sources}
for name, markers in {
    'hosted-678efc2e-144713379406.log': ('ETIMEDOUT', 'runner-docker-hosted.mjs:107:10'),
    'hosted-678efc2e-runner-docker-artifact.log': ('ETIMEDOUT',),
    'hosted-678efc2e-runner-docker-sshd.log': (),
    'hosted-8830e970-144722877143.log': (
        '"probe":1,"elapsedMs":3204,"result":0',
        '"probe":2,"elapsedMs":267,"result":1',
        '"probe":4,"elapsedMs":873,"result":0',
        '"applicationResourcesClosed":true',
        '"coldAndWarmReady":true',
    ),
    'local-runner-docker-graph.log': ('cannot enter cgroupv2',),
    'local-runner-docker-graph-default-cgroup.log': ('loaded',),
    'local-runner-docker-graph-trace.log': ('"action":"destroy"', '"result":0'),
}.items():
    path = f'ci-logs/{name}'
    entries[path] = (root / path).read_bytes()
    assert all(marker.encode() in entries[path] for marker in markers), path

metadata = 'ci-logs/hosted-8830e970-144722877143.json'
entries[metadata] = (root / metadata).read_bytes()
job = json.loads(entries[metadata])
assert job['head_sha'] == '8830e9708ecc00151943777a4667be8a2602b896'
assert job['conclusion'] == 'success'
write_entries_archive(
    root / 'docs/case-studies/issue-56/data/runner-docker-graph-trace.tar.gz',
    entries, len(sources),
)
