"""Verify a hosted cold browser receipt against its actual job and artifact."""

import hashlib
import json
from pathlib import Path
import subprocess
import sys
from zipfile import ZipFile

from evidence_bundle import write_entries_archive
from hosted_evidence import source_reader


root = Path(__file__).resolve().parents[2]
revision, = sys.argv[1:]
sha = subprocess.check_output(
    ['git', 'rev-parse', '--verify', '--end-of-options', f'{revision}^{{commit}}'],
    cwd=root, text=True).strip()
slug = sha[:8]
entries = {}
source = source_reader(root, sha, entries)


def load(name):
    entries[name] = (root / name).read_bytes()
    return json.loads(entries[name])


run = load(f'ci-logs/hosted-verification-{slug}-checks.json')
assert run['headSha'] == sha and run['name'] == 'Checks and release', 'workflow revision'
job, = [item for item in run['jobs'] if item['name'] == 'Browser e2e (chromium, shard 1/10)']
assert job['status'] == 'completed' and job['conclusion'] == 'success', 'Chromium job'
step, = [item for item in job['steps']
         if item['name'] == 'Verify automatic first browser preparation']
assert step['status'] == 'completed' and step['conclusion'] == 'success', 'preparation step'

artifact = load(f'ci-logs/hosted-{slug}-chromium-1-artifact.json')
assert not artifact['expired'] and artifact['name'] == 'browser-chromium-1'
assert artifact['workflow_run']['id'] == run['databaseId']
assert artifact['workflow_run']['head_sha'] == sha
zip_path = root / f'ci-logs/hosted-{slug}-chromium-1.zip'
with zip_path.open('rb') as raw:
    digest = 'sha256:' + hashlib.file_digest(raw, 'sha256').hexdigest()
    assert artifact['digest'] == digest, 'artifact digest'

with ZipFile(zip_path) as bundle:
    for path, limit in [('browser-preparation.log', 65536), ('browser-preparation.png', 1048576)]:
        info, = [item for item in bundle.infolist() if item.filename == path]
        assert 0 < info.file_size <= limit, path
        entries[f'artifact/{path}'] = bundle.read(info)
receipt = json.loads(entries['artifact/browser-preparation.log'].splitlines()[-1])
expected = dict(initialExecutableAbsent=True, preparedBySharedLaunch=True,
                headed=True, reused=True, resourcesClosed=True, liveProvider=False)
assert receipt.keys() == expected.keys() and all(
    receipt[key] is value for key, value in expected.items()), 'browser preparation receipt'
assert entries['artifact/browser-preparation.png'].startswith(b'\x89PNG\r\n\x1a\n')

for path in ['js/src/browser/preparation.js', 'js/src/cv/browser.js',
             'js/src/server/runner-transport.js', 'js/src/server/worker-client.js',
             'experiments/issue-56/browser-preparation-native.mjs', '.github/workflows/release.yml']:
    source(path)
for name in [Path(__file__).name, 'evidence_bundle.py', 'hosted_evidence.py']:
    path = Path(__file__).resolve().with_name(name)
    entries[f'collector/{name}'] = path.read_bytes()
entries['metadata.json'] = (json.dumps(dict(
    sha=sha, run=run['databaseId'], job=job['databaseId'], artifact=artifact['id'],
    receipt=receipt, workflowConclusion=run['conclusion'], acceptedInventoryRows=[]),
    indent=2) + '\n').encode()
write_entries_archive(root / f'ci-logs/managed-browser-hosted-{slug}.tar.gz', entries)
