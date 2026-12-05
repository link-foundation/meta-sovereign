"""Verify and archive the hosted timeout and exact-parent restoration probe."""
import json

from evidence_bundle import bundle, evidence_context, evidence_logs


root, _, read = evidence_context(__file__, 'unread-empty-list')
parent = read('parent')
assert '"restored":false' in parent and '"list":false' in parent
assert "state: [ 'paused' ]" in parent and 'ERR_ASSERTION' in parent
assert "+ 'settled'" in parent and "- 'waiting'" in parent
assert '"cases":2,"pageErrors":[],"liveProvider":false' in read('chromium')
assert 'pass 45' in read('node') and 'fail 0' in read('node')
hosted = read('hosted').splitlines()
assert 'the already-read selected chat gets the first eligible reply' in hosted[1104]
assert 'locator.waitFor: Timeout 30000ms exceeded' in hosted[1110]
assert 'data-browser-unread-result="stopped"' in hosted[1112]
assert 'data-browser-unread-result="stopped"' in read('hosted-scenario')
mcp = json.loads((root / 'ci-logs/unread-empty-list-mcp.json').read_text())
assert mcp['errors'] == [] and 'Watcher detail: owner-stopped' in mcp['result']
assert 'The original provider view was restored.' in mcp['result']
assert mcp['stats'] == {
    'draft': '', 'visits': ['8'], 'sends': 2,
    'replies': {'7': 'Здравствуйте, благодарю, ожидаю.', '8': 'Thank you, I will wait.'},
}
assert not read('diff').strip()
assert ('warning  Arrow function has a complexity of 17. Maximum allowed is 15'
        in read('lint') and '0 errors, 1 warning' in read('lint'))
assert read('lint').replace('193:27', '188:27') == read('parent-lint')
parent_sha = '47deb6cf12bb3954d60bb344d6ac35246cc2e64c'
sources = [
    'js/src/sources/browser-chat-view-state.js',
    'js/tests/helpers/e2e-unread-notice-controls.mjs',
    'experiments/issue-56/unread-empty-list.py',
    'experiments/issue-56/collect-unread-empty-list.py',
    'docs/case-studies/issue-56/ci-unread-empty-list.md',
]
bundle(root, [*sources, *evidence_logs(root, 'unread-empty-list')],
       'docs/case-studies/issue-56/data/ci-unread-empty-list.tar.gz',
       dict(parent=parent_sha, hosted_job=144602367902,
            hosted_timeout_line=1111, actual_parent_failed_field='list',
            native_cases=2, focused_node=45, fixture_sends=2, fixture_visits=1,
            live_provider=False, issue_complete=False, exact_head_ci_required=True),
       'issue-56-unread-empty-list/*.png',
       before={name: parent_sha for name in sources[:2]})
