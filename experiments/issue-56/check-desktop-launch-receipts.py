"""Check the launch collector against preserved current and legacy job logs."""
import json
from pathlib import Path
import sys
import tarfile
from hosted_browser_layout import read_browser_layout
from hosted_evidence import (
    browser_scenario_names, read_packaged_desktop_receipt, source_reader,
)

root = Path(__file__).resolve().parents[2]
revision, slug = sys.argv[1:]
launcher = 'experiments/issue-56/desktop-packaged-launch.mjs'
source = source_reader(root, revision, {})
current = source(launcher)
platforms = {'linux-x64': ('linux', 'x64'), 'linux-arm64': ('linux', 'arm64'),
             'windows-x64': ('win32', 'x64'), 'windows-arm64': ('win32', 'arm64'),
             'macos': ('darwin', 'arm64')}
legacy_name = 'docs/case-studies/issue-56/data/desktop-runner-hosted-cd4cd0b5.tar.gz'
with tarfile.open(root / legacy_name) as archive:
    legacy = archive.extractfile(launcher).read().decode()
    for platform, (os_name, architecture) in platforms.items():
        old_path = f'ci-logs/hosted-cd4cd0b5-desktop-{platform}.log'
        old = archive.extractfile(old_path).read().decode().splitlines()
        old_line, _ = read_packaged_desktop_receipt(old, os_name, architecture, legacy)
        path = root / 'ci-logs' / f'hosted-{slug}-desktop-{platform}.log'
        lines = path.read_text().splitlines()
        number, receipt = read_packaged_desktop_receipt(lines, os_name, architecture, current)
        print(f'{platform}: verified {old_path}:{old_line} and {path.name}:{number}')

mutations = [dict(receipt, desktopRunnerReady=False),
             dict(receipt, desktopRunnerDrained=1),
             dict(receipt, arch='x64'), dict(receipt, liveProvider=True)]
missing = dict(receipt)
del missing['desktopRunnerDrained']
for changed in [*mutations, missing]:
    try:
        read_packaged_desktop_receipt([json.dumps(changed)], os_name, architecture, current)
    except AssertionError:
        continue
    raise AssertionError(f'accepted a contradictory receipt: {changed}')
print('Refused five contradictory receipts.')

for revision, expected_count in [(revision, 9), ('cd4cd0b5', 4)]:
    source = source_reader(root, revision, {})
    registration, count = read_browser_layout(source)
    assert count == expected_count
    for group in ['desktop-appearance', 'vk-token']:
        names = browser_scenario_names(source, group)
        print(f'{revision} {group}: shard {registration.index(group) % count + 1}/{count}, '
              f'{len(names)} scenarios')
