"""Preserve the exact registry, transport and signed runtime evidence."""

import hashlib
import json
from pathlib import Path
import sys

from evidence_bundle import write_entries_archive

root = Path(__file__).resolve().parents[2]
registry = Path(sys.argv[1])
logs = root / 'ci-logs'
runtime_receipt = 'codec-registry-isolated-runtimes.log'
checks = {
    runtime_receipt: ('ℹ pass 27', '27 passed | 0 failed', '27 pass\n 0 fail'),
    'codec-registry-old-numbers.log': ('ℹ fail 2',),
    'codec-registry-private-runner.log': (
        '"nativeScreen":true', '"checksumRefusal":true',
        '"coldAndWarmReady":true', '"stopConfirmed":true',
    ),
    'codec-registry-toolchain-tests.log': ('ℹ pass 9',),
    'codec-registry-eslint.log': (),
    'codec-registry-lock-install.log': ('up to date',),
}
for name, fragments in checks.items():
    record = (logs / name).read_text()
    assert all(fragment in record for fragment in fragments), name
    if not fragments:
        assert not record.strip(), name

advisories = json.loads((logs / 'codec-registry-audit.json').read_text())
assert advisories['metadata']['vulnerabilities']['total'] == 0
assert (registry / 'node-shasums.txt').read_bytes().split() == (
    registry / 'node-shasums-verified.txt').read_bytes().split()
assert 'VALIDSIG ' in (registry / 'node-signature.log').read_text()
bundle = root / 'js/src/web/app.min.js'
assert bundle.read_bytes() == (registry / 'app.min.js').read_bytes()
metadata = {
    'linksNotation': '0.32.0', 'linoObjectsCodec': '1.2.0',
    'nodeMinimum': '26.13.1', 'nodePinned': '26.14.0', 'npmPinned': '12.2.3',
    'webBundleSha256': hashlib.sha256(bundle.read_bytes()).hexdigest(),
    'dockerManifestDigest': next(
        line.split(': ', 1)[1]
        for line in (registry / 'docker-node-26.14.0-headers.txt').read_text().splitlines()
        if line.startswith('docker-content-digest: ')
    ),
}
receipts = [
    *checks, 'codec-registry-audit.json', 'codec-registry-direct-deno.log',
]
sources = [
    'experiments/issue-56/lino-registry-runtimes.sh',
    'experiments/issue-56/lino-registry-preload.mjs',
    'experiments/issue-56/collect-lino-registry-codec.py',
    'js/src/server/runner-tools/prepare-node.sh',
]
entries = {
    **{f'checks/{name}': (logs / name).read_bytes() for name in receipts},
    **{name: (root / name).read_bytes() for name in sources},
    **{f'registry/{name}': (registry / name).read_bytes() for name in (
        'links-notation.json', 'lino-objects-codec.json', 'node-release.json',
        'node-release-keys-revision.txt', 'node-shasums.txt.asc',
        'node-shasums-verified.txt', 'node-signature.log',
    )},
    'metadata.json': (json.dumps(metadata, indent=2) + '\n').encode(),
}
write_entries_archive(
    root / 'docs/case-studies/issue-56/data/lino-registry-codec.tar.gz',
    entries, len(sources),
)
