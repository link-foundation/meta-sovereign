"""Verify and archive the hosted WhatsApp receipt failures and local correction."""
import json
import re
from evidence_bundle import changed_sources, evidence_context, evidence_logs, write_entries_archive

root, logs, read = evidence_context(__file__, 'local-whatsapp-receipts')
preceding_head = 'f0341eed8804ecfcdf9bd84271c8737b758497de'
receipt_lines = {
    '144742732690': 23093, '144742732993': 9965, '144742732994': 24043,
    '144742732997': 25183, '144742733040': 2946, '144742733048': 26539,
    '144742733074': 9071, '144742733083': 4858, '144742733097': 4854,
    '144742733115': 22076,
}
assert 'fail 5' in read('before')
assert 'pass 182' in read('node') and 'fail 0' in read('node')
assert '182 passed | 0 failed' in read('deno')
assert '182 pass' in read('bun') and '0 fail' in read('bun')
sources = changed_sources(root, 'fec0cf76')
sources += ['js/src/sources/whatsapp-send-receipt.js',
            'experiments/issue-56/evidence_bundle.py']
paths = sources + evidence_logs(root, 'local-whatsapp-receipts')
entries = {name: (root / name).read_bytes() for name in paths}
entries['metadata.json'] = (json.dumps({
    'hosted_head': preceding_head, 'hosted_run': 47243028659,
    'local_before': 'fec0cf76e9217a7cb713945dd1e43075676cefbb',
    'local_after_counts': {'node': 182, 'deno': 182, 'bun': 182},
    'production_source_changed': False,
}, indent=2) + '\n').encode()
escapes = re.compile(r'\x1b\[[0-9;]*m')
for job, line in receipt_lines.items():
    name = f'ci-logs/hosted-f0341eed-{job}.log'
    with (root / name).open() as raw:
        for number, content in enumerate(raw, 1):
            if number == line:
                assert 'WhatsApp returned no message receipt' in content, (job, number)
                entries[name] = f'{number}: {escapes.sub("", content)}'.encode()
                break
        else:
            raise AssertionError(f'missing line {line} from job {job}')
archive = root / 'docs/case-studies/issue-56/data/ci-whatsapp-receipts.tar.gz'
write_entries_archive(archive, entries, len(sources))
