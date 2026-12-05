"""Verify hosted unsigned mobile and ad-hoc macOS startup evidence."""

from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import struct
from zipfile import ZipFile

from evidence_bundle import write_entries_archive


root = Path(__file__).resolve().parents[2]
revision = '73d13c7e4ffedc0c134618be8f5537fbd17c43d1'
run_id = 47485131202
run_path = 'ci-logs/hosted-verification-73d13c7e-desktop.json'
run_bytes = (root / run_path).read_bytes()
run = json.loads(run_bytes)
assert (run['databaseId'], run['headSha'], run['status'], run['conclusion']) == (
    run_id, revision, 'completed', 'success')
entries = {run_path: run_bytes}
receipts = {}
for job_id, artifact_id, name, filename, steps, markers in (
    (145564904363, 15918567867, 'ios-simulator-launch', 'ios-launch.png', (8, 9, 10),
     ('CODE_SIGNING_ALLOWED=NO build', '** BUILD SUCCEEDED **',
      'Wrote screenshot to:', 'ios-simulator-launch has been successfully uploaded')),
    (145564904628, 15917918296, 'android-emulator-launch', 'android-launch.png', (11, 13, 14),
     ('BUILD SUCCESSFUL in ', 'Activity: foundation.link.meta.sovereign/.MainActivity',
      'Android WebView rendered the offline application and server recovery controls.',
      'android-emulator-launch has been successfully uploaded')),
    (145565760758, 15917654398, 'desktop-launch-macos', 'desktop-launch-macos.png',
     (9, 10, 13, 15, 16, 18),
     ('MACOS_ADHOC_SIGN: 1', 'macos-signing: adhoc', '{"packagedDesktop":true',
      'desktop-launch-macos has been successfully uploaded')),
):
    job, = (job for job in run['jobs'] if job['databaseId'] == job_id)
    assert job['conclusion'] == 'success'
    assert set(steps) <= {s['number'] for s in job['steps'] if s['conclusion'] == 'success'}
    base = f'ci-logs/hosted-artifact-{artifact_id}'
    metadata = (root / (base + '.json')).read_bytes()
    artifact = json.loads(metadata)
    assert (artifact['id'], artifact['name'], artifact['expired']) == (artifact_id, name, False)
    assert (artifact['workflow_run']['id'], artifact['workflow_run']['head_sha']) == (
        run_id, revision)
    data = (root / (base + '.zip')).read_bytes()
    digest = sha256(data).hexdigest()
    assert len(data) == artifact['size_in_bytes'] <= 1024 * 1024
    assert artifact['digest'] == 'sha256:' + digest
    with ZipFile(BytesIO(data)) as archive:
        info, = archive.infolist()
        assert info.filename == filename and info.file_size < 1024 * 1024
        png = archive.read(info)
    assert png[:16] == b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR'
    width, height = struct.unpack('>II', png[16:24])
    assert 200 <= width <= 4096 and 200 <= height <= 4096
    raw_log = (root / f'ci-logs/hosted-job-{job_id}.log').read_bytes()
    lines = raw_log.decode().split('\n')
    hits = {marker: [n for n, line in enumerate(lines, 1) if marker in line]
            for marker in markers}
    assert all(hits.values())
    if name == 'desktop-launch-macos':
        line, = hits['{"packagedDesktop":true']
        launch = json.loads(lines[line - 1].split(' ', 1)[1])
        assert launch['platform'] == 'darwin'
        assert all(launch[field] is True for field in (
            'packagedDesktop', 'packaged', 'visible', 'backendReady',
            'runtimeDrained', 'cleanExit'))
    excerpts = sorted({n for numbers in hits.values() for n in numbers})
    entries[base + '.json'] = metadata
    entries[base + '.zip'] = data
    entries[f'hosted/hosted-job-{job_id}-excerpts.log'] = ''.join(
        f'{number}: {lines[number - 1]}\n' for number in excerpts).encode()
    receipts[name] = {
        'job': job_id, 'artifact': artifact_id, 'steps': steps, 'logLines': hits,
        'artifactSha256': digest, 'rawLogSha256': sha256(raw_log).hexdigest(),
        'screenshotDimensions': [width, height],
    }
entries['hosted/native-startup-receipt.json'] = (
    json.dumps({'headSha': revision, 'run': run_id, 'startup': receipts}, indent=2)
    + '\n').encode()
for source in ('experiments/issue-56/' + Path(__file__).name,
               'experiments/issue-56/evidence_bundle.py'):
    entries[source] = (root / source).read_bytes()
write_entries_archive(
    root / 'docs/case-studies/issue-56/data/native-startup-hosted-73d13c7e.tar.gz', entries)
for name, receipt in receipts.items():
    print(name, receipt['screenshotDimensions'])
