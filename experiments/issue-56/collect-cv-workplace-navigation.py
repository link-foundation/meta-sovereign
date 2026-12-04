"""Reproduce the evidence bundle for native Add links and owner navigation."""
import json

from evidence_bundle import bundle, evidence_context

root, logs, read = evidence_context(__file__, 'local-cv-workplace-navigation')
names = ('verifyCvFullNavigation', 'refuseNavigationWithoutNativeAdd',
         'refuseNavigationAfterDismissedAdd')
canonical = dict(ownerSaves=1, verifiedSaves=1, newDocuments=2, direct=False)


def receipts(log):
    rows = (json.loads(line.split(' ', 1)[1]) for line in log.splitlines()
            if line.startswith('[browser-scenario] '))
    return {row['scenario']: row['result'] for row in rows
            if row['phase'] == 'passed' and row['scenario'] in names}


assert receipts(read('before')) == {names[0]: dict(canonical, verifiedSaves=0)}
for engine in ('chromium', 'webkit'):
    log = read(engine)
    assert f'OK ({engine})' in log and 'exit 0' in log
    assert log.count('"phase":"workplace-creation-handoff","accepted":true') == 2
    assert log.count('"phase":"workplace-creation-arrival","matched":true') == 1
    assert receipts(log) == {
        names[0]: canonical,
        names[1]: dict(canonical, verifiedSaves=0, direct=True),
        names[2]: dict(canonical, verifiedSaves=0, direct=True, dismissed=True),
    }

assert 'pass 42' in read('node') and 'fail 0' in read('node')
assert '42 passed | 0 failed' in read('deno')
assert '42 pass' in read('bun') and '0 fail' in read('bun')
assert not read('diff').strip()
mcp = json.loads((logs / 'local-cv-workplace-navigation-mcp.json').read_text())
receipt = json.loads(mcp['content'][0]['text'].splitlines()[1])
assert receipt == {
    'ownerSaves': 1, 'authenticatedProvider': False, 'recordId': '987',
    'exactRecordReads': 1, 'exports': 4, 'detached': 1, 'phoneFits': True,
    'reloadRecovered': True, 'errors': [], 'newDocuments': 2,
}
stopped = json.loads(read('mcp-server').splitlines()[-1])
assert stopped['attachments'] == stopped['detached'] == stopped['ownerSaves'] == 1
assert stopped['errors'] == [] and stopped['lists'] == 0 and stopped['newDocuments'] == 2

case = 'docs/case-studies/issue-56'
pattern = 'issue-56-cv-workplace-navigation/*.png'
images = sorted((root / 'docs/screenshots').glob(pattern))
assert [image.name for image in images] == ['after.png', 'before.png', 'mcp-phone.png']
production = ['js/src/jobs/cv-watch-document.js', 'js/src/jobs/cv-watch-monitor.js']
base = '795afe89f0f2a052c456c3de2b0ad56d683d870d'
log_names = ['before', 'chromium', 'webkit', 'node', 'deno', 'bun',
             'format', 'lint', 'diff', 'mcp-server', 'mcp-console']
bundle(root, [
    *production,
    *[str(path.relative_to(root)) for path in images],
    *[f'ci-logs/local-cv-workplace-navigation-{name}.log' for name in log_names],
    'ci-logs/local-cv-workplace-navigation-mcp.json',
    f'{case}/cv-workplace-navigation.md',
    'js/tests/e2e-cv-created-workplace-hydrated-browser.mjs',
    'js/tests/helpers/e2e-cv-created-workplace-navigation.mjs',
    'experiments/issue-56/cv-created-workplace-browser-fixture.mjs',
    'experiments/issue-56/cv-created-workplace-mcp-server.mjs',
    'experiments/issue-56/cv-hydrated-workplace-mcp.mjs',
    'experiments/issue-56/collect-cv-workplace-navigation.py',
], f'{case}/data/cv-workplace-navigation.tar.gz', {
    'earlierSource': base,
    'authenticatedProvider': False,
    'ownerNavigations': 2,
    'runtimePasses': {'node': 42, 'deno': 42, 'bun': 42},
}, pattern, before=dict.fromkeys(production, base))
