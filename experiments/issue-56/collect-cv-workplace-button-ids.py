"""Verify native edit button identity and archive the fixtures and logs."""
import json

from evidence_bundle import bundle, evidence_context, evidence_logs

root, logs, read = evidence_context(__file__, 'local-cv-button-ids')
assert '"ownerSaves":1,"verifiedSaves":0' in read('before')
for browser in ('chromium', 'webkit'):
    output = read(browser)
    assert '"ownerSaves":1,"verifiedSaves":1,"refusals":8' in output
    assert '"before":1,"after":2,"added":1,"removed":0' in output
    assert f'OK ({browser})' in output
assert 'pass 42' in read('node') and 'fail 0' in read('node')
assert '42 passed | 0 failed' in read('deno')
assert '42 pass' in read('bun') and '0 fail' in read('bun')
assert 'pass 1' in read('contract')
mcp = json.loads((logs / 'local-cv-button-ids-mcp.json').read_text())
assert not mcp.get('isError', False)
result = json.loads(mcp['content'][0]['text'].splitlines()[1])
for field in ('newIdentityVerified', 'mismatchRetainsSnapshots', 'reloadDoesNotReplay', 'phoneFits'):
    assert result[field], field
assert result['ownerSaves'] == result['attachments'] == result['detached'] == 2
assert result['locales'] == ['ru', 'hi', 'zh', 'en']
assert result['errors'] == [] and not result['authenticatedProvider']

parent = '85bb4c681fe2a0bf70418f3446db1903508b2a38'
source = 'js/src/jobs/cv-workplace-created.js'
images = [f'docs/screenshots/issue-56-cv-workplace-button-ids/{name}.png'
          for name in ('before', 'after')]
assert all((root / image).read_bytes()[:8] == b'\x89PNG\r\n\x1a\n' for image in images)
bundle(root, [
    source, *images,
    'docs/case-studies/issue-56/cv-workplace-button-ids.md',
    'experiments/issue-56/collect-cv-workplace-button-ids.py',
    'experiments/issue-56/cv-created-workplace-browser-fixture.mjs',
    'experiments/issue-56/cv-created-workplace-fixture.mjs',
    'experiments/issue-56/cv-created-workplace-mcp-server.mjs',
    'js/tests/e2e-cv-created-workplace-buttons-browser.mjs',
    'js/tests/helpers/e2e-cv-created-workplace-buttons.mjs',
    *evidence_logs(root, 'local-cv-button-ids'),
], 'docs/case-studies/issue-56/data/cv-workplace-button-ids.tar.gz', {
    'parent': parent, 'focused_counts': {'node': 42, 'deno': 42, 'bun': 42},
    'incomplete_list_refusals': 8, 'external_writes': 0,
}, 'issue-56-cv-workplace-button-ids/*.png', before={source: parent})
