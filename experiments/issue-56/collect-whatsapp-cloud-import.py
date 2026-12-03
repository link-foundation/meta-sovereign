"""Verify and archive the WhatsApp Cloud event import evidence."""

import json

from evidence_bundle import changed_sources, evidence_context, evidence_logs, write_hashed_archive

prefix = 'whatsapp-cloud-import'
root, logs, read = evidence_context(__file__, prefix)
assert 'fail 4' in read('parent-node')
assert 'imported 0 messages from whatsapp' in read('parent-node')
assert 'Missing expected rejection' in read('parent-node')
for runtime, success in [('node', 'pass 68'), ('deno', '51 passed (27 steps)'),
                         ('bun', '68 pass')]:
    assert success in read(runtime)
for engine in ('chromium', 'webkit'):
    assert f'OK ({engine})' in read(engine)
    assert '"file":2,"paste":2,"offline":2,"drafts":1,"destinations":3,"sends":0' in read(engine)
for fixture in ('parent-fixture', 'after-fixture'):
    assert json.loads(read(fixture).splitlines()[-1]) == {
        'sends': 0, 'liveProvider': False, 'resourcesClosed': True,
    }

raw = json.loads((logs / f'{prefix}-mcp.json').read_text())
receipt = json.loads(raw['content'][0]['text'].split('### Result\n')[1].split('\n###')[0])
assert receipt['statuses'] == [200, 200]
assert receipt['receipt'] == 'Imported 2 messages from whatsapp-cloud-import-fixture.json.'
assert len(receipt['destinations']) == 3 and receipt['size'] == {'content': 390, 'viewport': 390}
assert receipt['exceptions'] == receipt['external'] == []
assert not read('lint').strip() and not read('diff').strip()

sources = [name for name in changed_sources(root) if name != 'js/src/web/app.min.js']
write_hashed_archive(
    root, root / f'docs/case-studies/issue-56/data/{prefix}.tar.gz',
    [*sources, *evidence_logs(root, prefix)],
    {
        'parent': '4a78be3adbee1b7927376a01b254cfd167e6b59c',
        'liveProvider': False,
        'openCriteria': ['QA02', 'QA04', 'QA06'],
        'references': [
            'https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/overview/',
            'https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages/',
        ],
    },
    len(sources),
)
