"""Preserve the connect-only browser regression and independent receipts."""

import json
from pathlib import Path

from evidence_bundle import write_entries_archive


root = Path(__file__).resolve().parents[2]
prefix = 'ci-logs/issue56-browser-peer-sync-'
entries = {}


def preserve(name):
    entries[name] = (root / name).read_bytes()
    return entries[name]


for runner, expected in {
    'node': ('pass 32', 'fail 0'),
    'deno': ('2 passed', '0 failed'),
    'bun': ('2 pass', '0 fail'),
    'bundle': ('js/src/web/app.min.js',),
    'lint': (),
    'chromium': ('closed, persisted, read server and reopened', 'OK (chromium)'),
    'webkit': ('closed, persisted, read server and reopened', 'OK (webkit)'),
    'settings-webkit': ('closed, persisted, read server and reopened', 'OK (webkit)'),
}.items():
    output = preserve(prefix + runner + '.log').decode()
    assert all(value in output for value in expected), runner

before, after = preserve(prefix + 'mcp.log').decode().splitlines()
assert before.startswith('Parent 73d13c7e via Playwright MCP: ')
assert json.loads(before.split(': ', 1)[1]) == {
    'signalingOpened': 1, 'peerSyncControls': 0,
}
assert json.loads(after.split(': ', 1)[1]) == {
    'sessionsClosed': 2, 'disabledSignaling': 0, 'serverRead': True,
    'localRecordRetained': True, 'sessionsReopened': 2,
}
for phase in ('before', 'after', 'mobile'):
    assert preserve(f'docs/screenshots/issue-56-browser-peer-sync/{phase}.png').startswith(
        b'\x89PNG\r\n\x1a\n')

for name in (
    'js/src/sync/peer.js', 'js/src/web/connection-prefs.js',
    'js/src/web/locales/connection-settings.js', 'js/src/web/webrtc-sync.js',
    'js/tests/browser-peer-sync.test.js', 'js/tests/e2e-browser-preferences.mjs',
    'experiments/issue-56/browser-peer-sync-mcp.mjs',
    'experiments/issue-56/evidence_bundle.py',
    f'experiments/issue-56/{Path(__file__).name}',
):
    preserve(name)
write_entries_archive(
    root / 'docs/case-studies/issue-56/data/browser-peer-sync.tar.gz', entries)
