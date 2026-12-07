"""Preserve the macOS transport failure and bounded local replay results."""

from pathlib import Path
import subprocess

from evidence_bundle import write_entries_archive

root = Path(__file__).resolve().parents[2]
test = 'js/tests/e2e-chat-loading-browser.mjs'
head = 'd6891b2ab4dea45ca1e95b8e846c69b49b294265'
fixed_head = '678efc2e76cf1070377e5daacb3d2d5da4acd1ea'
entries = {
    f'hosted/{test}': subprocess.check_output(['git', 'show', f'{head}:{test}'], cwd=root),
    f'hosted-fixed/{test}': subprocess.check_output(['git', 'show', f'{fixed_head}:{test}'], cwd=root),
    test: (root / test).read_bytes(),
    str(Path(__file__).relative_to(root)): Path(__file__).read_bytes(),
}
for name, markers in {
    'hosted-d6891b2a-144695442639.log': (
        'resized-columns-reload","phase":"passed',
        'stories-disabled-reload","phase":"failed',
        'FAIL (webkit): page.reload: The network connection was lost.',
    ),
    'local-chat-loading-webkit-baseline.log': ('OK (webkit)',),
    'local-chat-loading-webkit-settings-reload.log': ('OK (webkit)',),
    'local-chat-loading-chromium-settings-reload.log': ('OK (chromium)',),
    'hosted-678efc2e-144715658228.log': (
        'resized-columns-reload","phase":"passed',
        'stories-disabled-reload","phase":"passed',
        'Completed chat-loading in 16322ms; exit 0',
    ),
    'hosted-678efc2e-144715658228.json': (
        fixed_head, '"conclusion":"success"', '"id":144715658228',
    ),
}.items():
    path = f'ci-logs/{name}'
    entries[path] = (root / path).read_bytes()
    assert all(marker.encode() in entries[path] for marker in markers), path

write_entries_archive(
    root / 'docs/case-studies/issue-56/data/ci-webkit-stories-reload.tar.gz', entries, 4,
)
