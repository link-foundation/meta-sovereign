"""Verify and archive the WhatsApp outgoing delivery receipts and their UI evidence."""

import json

from evidence_bundle import changed_sources, evidence_context, evidence_logs, write_hashed_archive

prefix = 'local-whatsapp-delivery'
parent = 'd6891b2ab4dea45ca1e95b8e846c69b49b294265'
root, logs, read = evidence_context(__file__, prefix)
assert all(fragment in read('parent') for fragment in (
    'fail 2', 'msg:whatsapp:wamid.fixture-out', 'Missing expected rejection',
))
for runtime, success in [('node', 'fail 0'), ('deno', '0 failed'), ('bun', '0 fail')]:
    assert success in read(runtime)
    assert 'signed Cloud delivery receipts update the exact persisted outgoing message without sending again' in read(runtime)
for engine in ('chromium', 'webkit'):
    assert f'OK ({engine})' in read(engine)
    assert '"accepted":true,"failed":true,"delivered":true,"read":true,"graphRequests":1' in read(engine)
    assert f'OK ({engine})' in read(f'live-{engine}')


def mcp(phase):
    receipt = json.loads((logs / f'{prefix}-mcp-{phase}.json').read_text())
    assert receipt['external'] == receipt['errors'] == []
    assert receipt['width'] == 390
    return receipt


before, after = mcp('before'), mcp('after')
assert before['delivery'] == 'Sent' and not before['nativeId']
assert after['messageId'] == 'msg:whatsapp:wamid.fixture-out'
assert after['states'] == ['accepted', 'failed', 'delivered', 'read'] and after['copies'] == 1
assert 'Delivery states updated (1)' in after['receipt']
assert json.loads(read('after-server').splitlines()[-1]) == {
    'sends': 1, 'liveProvider': False, 'resourcesClosed': True,
}
assert not read('lint').strip() and not read('diff').strip()
sources = changed_sources(root, parent)
write_hashed_archive(
    root, root / 'docs/case-studies/issue-56/data/whatsapp-delivery-receipts.tar.gz',
    [*sources, *evidence_logs(root, prefix)],
    {
        'parent': parent,
        'liveProvider': False,
        'openCriteria': ['QA02', 'QA04', 'QA06'],
        'references': [
            'https://developers.facebook.com/documentation/business-messaging/whatsapp/reference/whatsapp-business-phone-number/message-api/',
            'https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages/status/',
        ],
    },
    len(sources),
)
