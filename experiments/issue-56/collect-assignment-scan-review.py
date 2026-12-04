"""Verify the finite scanned-PDF reproduction and preserve its artifacts."""
import json
from evidence_bundle import bundle, changed_sources, evidence_context

root, logs, read = evidence_context(__file__, 'local-assignment-scan')
assert 'fail 1' in read('before') and 'assignment-source-unreadable' in read('before')
assert 'OK (chromium)' in read('before-chromium')
assert 'pass 44' in read('node') and 'fail 0' in read('node')
assert '44 passed | 0 failed' in read('deno')
assert '44 pass' in read('bun') and '0 fail' in read('bun')
assert 'pass 1' in read('ci-contract')
probe = json.loads(read('probe'))
assert probe['pages'] == 1 and probe['textItems'] == 0
assert probe['image'] == {'width': 420, 'height': 190, 'bytes': 239400, 'kind': 2}
for name in ['chromium-group', 'webkit']:
    output = read(name)
    assert '[assignment-scan] {"modelCalls":1,"refusals":2,"reads":4,"closed":true,"submissions":0}' in output
    assert f'OK ({name.split("-")[0]})' in output
mcp = json.loads((logs / 'local-assignment-scan-mcp.json').read_text())
assert not mcp.get('isError', False)
assert 'Reviewed PDF scan transcription' in mcp['content'][0]['text']
assert '"errors":[]' in mcp['content'][0]['text'].replace(' ', '').replace('\n', '')
fixture = json.loads(read('mcp-server').splitlines()[-1])
assert fixture['sources'] == [True, True] and fixture['modelCalls'] == 1
assert not fixture['externalWrites'] and not fixture['submissions']
for name in ['before', 'review', 'after']:
    assert (root / f'docs/screenshots/issue-56-assignment-scan-{name}.png').read_bytes()[:8] == b'\x89PNG\r\n\x1a\n'
bundle(root, [
    *changed_sources(root, 'cf61447b'),
    *[str(p.relative_to(root)) for p in sorted(logs.glob('local-assignment-scan-*'))
      if p.suffix in ('.log', '.json') and p.name != 'local-assignment-scan-archive.log'],
], 'docs/case-studies/issue-56/data/assignment-scan-review.tar.gz', {
    'parent': 'cf61447b86bf4e0973139bc74b63acefbf7e80ef',
    'focused_counts': {'node': 44, 'deno': 44, 'bun': 44},
    'submitted_forms': 0, 'external_writes': 0,
    'remaining': 'General scanned PDFs, OCR, native notifications and authenticated QA24.'
}, 'issue-56-assignment-scan-*.png', before={
    'js/src/assignments/source-pdf-worker.js': 'cf61447b',
    'js/src/assignments/source-image.js': 'cf61447b',
})
