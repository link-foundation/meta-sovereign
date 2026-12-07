"""Verify and archive the linked GIF reproduction and its focused checks."""
import json

from evidence_bundle import bundle, changed_sources, evidence_context

prefix = 'local-assignment-gif'
root, _, read = evidence_context(__file__, prefix)
checks = {
    'node-before': ('fail 2', 'assignment-source-unreadable'),
    'chromium-before': ('OK (chromium)',),
    'node-final': ('pass 23', 'fail 0'),
    'bun-final': ('23 pass', '0 fail'),
    'deno-final': ('12 passed | 0 failed',),
}
outcome = '[assignment-gif] {"modelCalls":1,"refusals":2,"reads":4,"closed":true,"submissions":0}'
for browser in ('chromium', 'webkit'):
    checks[f'{browser}-after'] = (outcome, f'OK ({browser})')
for name, fragments in checks.items():
    assert all(fragment in read(name) for fragment in fragments), name
fixture = json.loads(read('mcp-server').splitlines()[-1])
assert fixture['sources'] == [True, True] and fixture['modelCalls'] == 1
assert not fixture['externalWrites'] and not fixture['submissions']
for stage in ('before', 'review', 'after'):
    screenshot = root / f'docs/screenshots/issue-56-assignment-gif-{stage}.png'
    assert screenshot.read_bytes().startswith(b'\x89PNG\r\n\x1a\n')

parent = 'b5635a312a2d741e576f7e1d28750e9107359d51'
sources = [name for name in changed_sources(root, parent)
           if name != 'js/src/web/app.min.js' and not name.startswith('docs/screenshots/')
           and '/__pycache__/' not in name]
logs = [f'ci-logs/{prefix}-{name}.log' for name in (
    *checks, 'format-final', 'lint-parser', 'mcp-server', 'web-build-final',
)]
bundle(root, [*sources, *logs],
       'docs/case-studies/issue-56/data/assignment-gif-review.tar.gz', {
           'parent': parent,
           'focused_counts': dict(node=23, bun=23, deno=12),
           'submitted_forms': 0, 'external_writes': 0,
       }, 'issue-56-assignment-gif-*.png', before={
           'js/src/assignments/source-image.js': parent,
       })
