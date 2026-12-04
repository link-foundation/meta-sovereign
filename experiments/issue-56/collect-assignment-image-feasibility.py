"""Preserve the bounded local and network-isolated OCR observations."""

import json
from pathlib import Path

from evidence_bundle import write_entries_archive

root = Path(__file__).resolve().parents[2]
sources = (
    'experiments/issue-56/assignment-image-ocr-feasibility.mjs',
    'docs/screenshots/issue-56-workplace-alias/phone.png',
    str(Path(__file__).relative_to(root)),
)
entries = {source: (root / source).read_bytes() for source in sources}
for name in ('local-assignment-image-ocr.log', 'local-assignment-image-ocr-offline.log'):
    path = f'ci-logs/{name}'
    entries[path] = (root / path).read_bytes()
    result = json.loads(entries[path])
    assert (result['width'], result['height']) == (316, 616), path
    assert result['matchedWorkplace'] is True, path
    assert result['characters'] > 0, path

write_entries_archive(
    root / 'docs/case-studies/issue-56/data/assignment-image-feasibility.tar.gz',
    entries, len(sources),
)
