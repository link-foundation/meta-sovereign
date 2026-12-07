"""Verify and archive the WhatsApp contact-card reproduction."""

import json
import subprocess

from evidence_bundle import (
    changed_sources,
    evidence_context,
    evidence_logs,
    write_entries_archive,
)

root, _, read = evidence_context(__file__, 'whatsapp-contact')
parent = 'b32edc48231619ef117dd4bd151b73a91985b4b2'
parent_failure = read('parent-node')
assert 'Expected values' in parent_failure
assert "-   'mailto:Hiring+Review@example.test'" in parent_failure
assert "-   'tel:+12025550146'" in parent_failure
for runtime, success in [('node', 'pass 44'), ('deno', '44 passed'), ('bun', '44 pass')]:
    assert success in read(runtime)
for browser, backend in [('chromium', 'chromium'), ('webkit', 'webkit'),
                         ('referral-browser', 'chromium')]:
    receipt = read(browser)
    assert f'OK ({backend})' in receipt and '"sends":0' in receipt
    assert '"resourcesClosedOnExit":true' in receipt
for fixture in ['parent-fixture', 'after-fixture']:
    assert json.loads(read(fixture).splitlines()[-1]) == {
        'sends': 0, 'liveProvider': False, 'resourcesClosed': True,
    }

raw_mcp = json.loads(
    (root / 'ci-logs/whatsapp-contact-mcp.json').read_text())
mcp = json.loads(raw_mcp['content'][0]['text'].split('### Result\n')[1].split('\n###')[0])
assert mcp['posts'] == [200, 200] and mcp['external'] == mcp['fail'] == []
assert [entry['width'] for entry in mcp['metrics']] == [1180, 390]
assert all(entry['requiresReview'] and not entry['activeTargets'] and
           entry['viewport']['visible'] == entry['viewport']['layout']
           for entry in mcp['metrics'])
assert not read('lint').strip() and not read('diff').strip()

sources = (name for name in changed_sources(root) if name != 'js/src/web/app.min.js')
names = [*sources, *evidence_logs(root, 'whatsapp-contact')]
entries = {name: (root / name).read_bytes() for name in sorted(set(names))}
for name in ['js/src/message-link-targets.js', 'js/src/sources/message-text-links.js',
             'js/src/sources/whatsapp-message-fields.js',
             'js/src/automation/question-pending-plan.js',
             'js/src/web/question-evidence.js']:
    entries[f'before/{name}'] = subprocess.check_output(
        ['git', 'show', f'{parent}:{name}'], cwd=root)
entries['metadata.json'] = (json.dumps({
    'parent': parent,
    'parentPreview': {'drafts': 0, 'reason': 'question-turn-unavailable', 'targets': 0},
    'acceptance': 'QA04 remains open',
    'liveProvider': False,
}, indent=2) + '\n').encode()
write_entries_archive(root / 'docs/case-studies/issue-56/data/whatsapp-contact.tar.gz', entries)
