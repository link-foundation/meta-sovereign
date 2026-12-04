"""Verify parent refusal and the routed native Save proof."""
import json

from evidence_bundle import bundle, changed_sources, evidence_context

root, logs, read = evidence_context(__file__, 'local-cv-hidden')
assert 'fail 1' in read('before') and 'false !== true' in read('before')
assert '"ownerSaves":1,"verifiedSaves":0' in read('before-chromium')
assert 'pass 58' in read('node') and 'fail 0' in read('node')
assert '58 passed | 0 failed' in read('deno')
assert '58 pass' in read('bun') and '0 fail' in read('bun')
assert 'pass 1' in read('contract')
for browser in ['chromium', 'webkit']:
    output = read(browser)
    assert '"ownerSaves":2,"verifiedSaves":1,"metadataMismatchRefused":true' in output
    assert f'OK ({browser})' in output
    assert '"verified":true' in output and '"verified":false' in output
mcp = json.loads((logs / 'local-cv-hidden-mcp.json').read_text())
assert not mcp.get('isError', False)
result = json.loads(mcp['content'][0]['text'].splitlines()[1])
assert result['starts'] == result['stops'] == result['attachments'] == result['detached'] == 1
assert result['ownerSaves'] == result['recordNavigations'] == 2
assert result['errors'] == [] and result['nativeProviderFixture'] and not result['authenticatedProvider']
assert all(row['workplace']['recordId'] == '123' for row in result['snapshots'])
assert [row['workplace']['checked'] for row in result['snapshots']] == [True, False]
for name in ['before', 'after', 'mismatch']:
    assert (root / f'docs/screenshots/issue-56-cv-hidden-employer/{name}.png').read_bytes()[:8] == b'\x89PNG\r\n\x1a\n'

parent = 'bfe7756a2da0daf6ebc092ec5201394ab33ee29a'
bundle(root, [
    *changed_sources(root, parent),
    *[str(p.relative_to(root)) for p in sorted(logs.glob('local-cv-hidden-*'))
      if p.suffix in ('.log', '.json') and p.name != 'local-cv-hidden-archive.log'],
], 'docs/case-studies/issue-56/data/cv-hidden-employer.tar.gz', {
    'parent': parent,
    'focused_counts': {'node': 58, 'deno': 58, 'bun': 58},
    'native_owner_saves': 2, 'verified_saves': 1, 'external_writes': 0,
    'remaining': 'Client-only IDs, insufficient export evidence and authenticated HH18 acceptance.',
}, 'issue-56-cv-hidden-employer/*.png', before={
    'js/src/jobs/cv-watch-verification.js': parent,
})
