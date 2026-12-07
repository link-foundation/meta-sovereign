"""Verify the linked WebP reproduction and preserve only its evidence."""
import json
from evidence_bundle import bundle, changed_sources, evidence_context, evidence_logs

root, _, read = evidence_context(__file__, 'local-assignment-webp')
before = read('node-before')
assert 'fail 2' in before and 'assignment-source-unreadable' in before
assert 'OK (chromium)' in read('chromium-before')
assert 'pass 39' in read('node') and 'fail 0' in read('node')
assert '39 passed | 0 failed' in read('deno')
assert '39 pass' in read('bun') and '0 fail' in read('bun')
assert 'pass 1' in read('ci-contract')
for browser in ['chromium', 'webkit']:
    report = read(f'{browser}-visual-group')
    assert '[assignment-webp] {"modelCalls":1,"refusals":2,"reads":4,"closed":true,"submissions":0}' in report
    assert f'OK ({browser})' in report
mcp = json.loads((root / 'ci-logs/local-assignment-webp-mcp.json').read_text())
assert not mcp.get('isError', False)
result = json.loads(mcp['content'][0]['text'].splitlines()[1])
assert result['disabledBeforeTranscription'] and result['width'] == dict(viewport=390, content=390)
assert not result['errors'] and result['resolved'].endswith('/webp-instructions.webp')
fixture = json.loads(read('mcp-server').splitlines()[-1])
assert fixture['sources'] == [True, True] and fixture['modelCalls'] == 1
assert not fixture['externalWrites'] and not fixture['submissions']
for stage in ['before', 'review', 'after']:
    image = root / f'docs/screenshots/issue-56-assignment-webp-{stage}.png'
    assert image.read_bytes().startswith(b'\x89PNG\r\n\x1a\n')
parent = '86f243099104911d39c24b461e899876f01f2284'
bundle(root, [*changed_sources(root), *evidence_logs(root, 'local-assignment-webp')],
    'docs/case-studies/issue-56/data/assignment-webp-review.tar.gz', {
        'parent': parent,
        'focused_counts': dict(node=39, deno=39, bun=39),
        'submitted_forms': 0, 'external_writes': 0,
        'remaining': 'Additional image and scan coverage, recognition, native notifications and authenticated QA24.',
    }, 'issue-56-assignment-webp-*.png', before={
        'js/src/assignments/source-image.js': parent,
        'js/src/web/form-assignment-source-links.js': parent,
    })
