"""Verify and archive the signed WhatsApp callback and browser receipts."""

import json

from evidence_bundle import changed_sources, evidence_context, evidence_logs, write_hashed_archive

prefix = 'local-whatsapp-webhook'
root, logs, read = evidence_context(__file__, prefix)
assert all(fragment in read('parent-node') for fragment in ('fail 2', '404 !== 200', '406 !== 200'))
for runtime, success in [('node', 'fail 0'), ('deno', '0 failed'), ('bun', '0 fail')]:
    assert success in read(runtime)
    assert 'signed status events and replays preserve known and deleted messages' in read(runtime)
for engine in ('chromium', 'webkit'):
    assert f'OK ({engine})' in read(engine)
    assert '"signed":2,"reviewDestinations":3,"sends":0' in read(engine)

def mcp(phase):
    raw = json.loads((logs / f'{prefix}-mcp-{phase}.json').read_text())
    return json.loads(raw['content'][0]['text'].split('### Result\n')[1].split('\n###')[0])

before, after = mcp('before'), mcp('after')
assert before['parentPanel'] == 0
assert '/hooks/whatsapp' in before['correctedWaiting']
assert after['accepted'] == after['status'] == 200 and len(after['destinations']) == 3
assert after['size'] == {'content': 390, 'viewport': 390}
assert after['errors'] == after['outside'] == []
assert json.loads(read('mcp-server').splitlines()[-1]) == {
    'sends': 0, 'liveProvider': False, 'resourcesClosed': True,
}
assert not read('lint').strip() and not read('diff').strip()
sources = [
    name for name in changed_sources(root)
    if name != 'js/src/web/app.min.js' and 'windows-worker-start' not in name
]
write_hashed_archive(
    root, root / 'docs/case-studies/issue-56/data/whatsapp-signed-webhook.tar.gz',
    [*sources, *evidence_logs(root, prefix)],
    {
        'parent': 'afb0cff187fc7e97cc5dc47ff18337b2f134ac51',
        'liveProvider': False,
        'openCriteria': ['QA02', 'QA04', 'QA06'],
        'references': [
            'https://developers.facebook.com/docs/graph-api/webhooks/getting-started',
            'https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/overview/',
        ],
    },
    len(sources),
)
