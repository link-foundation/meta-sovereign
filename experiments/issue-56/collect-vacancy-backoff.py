"""Verify the published blank-search refusal and the bounded discovery recovery."""

import json
import subprocess

from evidence_bundle import changed_sources, evidence_context, evidence_logs, write_entries_archive

prefix = 'local-vacancy-backoff'
parent = '7752070c1bdb904a3301848baebf134da05dd8a4'
root, logs, read = evidence_context(__file__, prefix)

refused = json.loads(read('browser-parent').splitlines()[-1])
assert refused['phase'] == 'failed' and refused['cards'] == 0
assert len(refused['nativeRequests']) == 2 and len(set(refused['nativeRequests'])) == 1
assert refused['providerClicks'] == 0
for engine in ('chromium', 'webkit'):
    output = read(engine)
    assert f'OK ({engine})' in output
    assert '"observedAtMs":[0,20000,60000],"providerClicks":0' in output
    assert '"reloads":1,"cards":2,"closed":true,"providerClicks":0' in output
for runtime, success in [('node', 'fail 0'), ('deno', '0 failed'), ('bun', '0 fail')]:
    output = read(runtime)
    assert success in output
    assert 'the discovery reload interval stops growing at ten minutes' in output
    assert 'the remaining discovery deadline also bounds the owned browser' in output

mobile = json.loads((logs / f'{prefix}-mcp.json').read_text())
assert mobile['width'] == mobile['documentWidth'] == 390
assert mobile['errors'] == mobile['external'] == []
assert mobile['cards'] == 2 and mobile['recovered']
assert mobile['stats']['requestTimesMs'][0] == [0, 20000, 60000]
assert mobile['stats']['providerClicks'] == 0 and mobile['stats']['closed']
closed = json.loads(read('mcp-server').splitlines()[-1])
assert closed['resourcesClosed'] and not closed['liveProvider']
assert not read('lint').strip() and not read('diff').strip()

sources = changed_sources(root, parent)
entries = {name: (root / name).read_bytes() for name in sorted(
    set([*sources, *evidence_logs(root, prefix)])
)}
reader = 'js/src/jobs/read-search.js'
entries[f'before/{reader}'] = subprocess.check_output(
    ['git', 'show', f'{parent}:{reader}'], cwd=root,
)
entries['metadata.json'] = (json.dumps({
    'parent': parent,
    'reference': 'https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/src/vacancies.mjs#L1087-L1146',
    'liveProvider': False,
    'openCriteria': ['HH02', 'HH03', 'HH05'],
}, indent=2) + '\n').encode()
write_entries_archive(
    root / 'docs/case-studies/issue-56/data/vacancy-search-adaptive-backoff.tar.gz',
    entries,
    len(sources) + 1,
)
