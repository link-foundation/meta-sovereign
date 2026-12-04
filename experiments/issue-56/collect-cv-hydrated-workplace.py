"""Reproduce the evidence bundle for passive hydrated workplace verification."""
import json

from evidence_bundle import bundle, evidence_context, evidence_logs

root, logs, read = evidence_context(__file__, 'local-cv-hydrated')
parent = read('before')
assert '"ownerSaves":1,"verifiedSaves":0,"newDocument":0' in parent
assert '"phase":"workplace-list-read","parsed":false' in parent
for engine in ('chromium', 'webkit'):
    log = read(engine)
    receipts = [json.loads(line.split(' ', 1)[1]) for line in log.splitlines()
                if line.startswith('[browser-scenario] ') and '"phase":"passed"' in line]
    assert [row['scenario'] for row in receipts] == [
        'verifyCvHydratedWorkplace', 'refuseSyntheticAdd', 'refuseAmbiguousIds']
    assert [row['result']['verifiedSaves'] for row in receipts] == [1, 0, 0]
    assert all(row['result']['ownerSaves'] == 1 and
               row['result']['newDocument'] == 0 for row in receipts)
    assert f'OK ({engine})' in log and 'exit 0' in log
assert 'pass 42' in read('node') and 'fail 0' in read('node')
assert '42 passed | 0 failed' in read('deno')
assert '42 pass' in read('bun') and '0 fail' in read('bun')
assert 'pass 1' in read('contract') and 'fail 0' in read('contract')
mcp = json.loads((logs / 'local-cv-hydrated-mcp.json').read_text())
receipt = json.loads(mcp['content'][0]['text'].splitlines()[1])
assert receipt == {
    'ownerSaves': 1, 'authenticatedProvider': False, 'recordId': '987',
    'exactRecordReads': 1, 'exports': 4, 'detached': 1,
    'phoneFits': True, 'reloadRecovered': True, 'errors': [],
}
stopped = json.loads(read('mcp-server').splitlines()[-1])
assert stopped['attachments'] == stopped['detached'] == stopped['ownerSaves'] == 1
assert stopped['errors'] == [] and stopped['lists'] == 0

case = 'docs/case-studies/issue-56'
pattern = 'issue-56-cv-workplace-hydrated/*.png'
images = sorted((root / 'docs/screenshots').glob(pattern))
assert sorted(image.name for image in images) == ['after.png', 'before.png', 'mcp-phone.png']
production = [f'js/src/jobs/cv-{name}.js' for name in (
    'save-cycle', 'watch-document', 'watch-monitor', 'watch-runtime',
    'watch-workplace-baseline', 'workplace-created')]
bundle(root, [
    *production,
    *[str(path.relative_to(root)) for path in images],
    *evidence_logs(root, 'local-cv-hydrated'),
    f'{case}/cv-hydrated-workplace.md',
    'js/tests/e2e-cv-created-workplace-hydrated-browser.mjs',
    'experiments/issue-56/cv-created-workplace-browser-fixture.mjs',
    'experiments/issue-56/cv-created-workplace-mcp-server.mjs',
    'experiments/issue-56/cv-hydrated-workplace-mcp.mjs',
    'experiments/issue-56/collect-cv-hydrated-workplace.py',
], f'{case}/data/cv-hydrated-workplace.tar.gz', {
    'earlierSource': 'c991f8a6ea2a6e5dd7ddb85e4c2db4e7fa0782b2',
    'authenticatedProvider': False,
    'sameDocument': True,
    'runtimePasses': {'node': 42, 'deno': 42, 'bun': 42},
}, pattern, before=dict.fromkeys(production, 'c991f8a6'))
