"""Preserve the exact hosted Forms failures and passing registry checks."""
import hashlib

from evidence_bundle import bundle, evidence_context, evidence_logs

root, logs, read = evidence_context(__file__, 'local-forms-ci')
assert 'pass 1' in read('contract') and 'fail 0' in read('contract')
assert 'ETIMEDOUT' in read('forms-assignment-before-split')
assert 'verifyLinkedDocx' in read('forms-assignment-before-split')
for browser in ('chromium', 'webkit'):
    group = read(f'forms-assignment-{browser}')
    assert 'verifyAssignmentPublicationUi started' in group
    assert 'verifyLinkedAssignmentImage started' in group
    assert '[assignment-image]' in group
    assert f'OK ({browser})' in group and 'exit 0' in group
    visual = read(f'forms-assignment-visual-instructions-{browser}')
    assert 'verifyLinkedAssignmentPhoto started' in visual
    assert 'verifyLinkedAssignmentScan started' in visual
    assert '[assignment-scan]' in visual and '[assignment-photo]' in visual
    assert 'verifyFormReviewUi' not in visual and 'verifyLinkedAssignmentSourceGraph' not in visual
    assert f'OK ({browser})' in visual and 'exit 0' in visual
    links = read(f'forms-assignment-linked-instructions-{browser}')
    assert 'verifyLinkedAssignmentInstructions started' in links
    for kind in ('MarkdownInstructions', 'PdfInstructions', 'TextAttachment', 'Docx'):
        assert f'verifyLinked{kind} started' in links
    assert 'verifyAssignmentPublicationUi' not in links
    assert f'OK ({browser})' in links and 'exit 0' in links

jobs = {
    144763929574: (1429, 1446, 'assertion failed: no repository creation or employer submissions'),
    144763930245: (1168, 1186, 'assertion failed: no repository creation or employer submissions'),
    144763929656: (2150, 2182, 'ETIMEDOUT'),
}
hashes = {}
for job_id, (start, end, reason) in jobs.items():
    source = logs / f'hosted-bfe7756a-{job_id}.log'
    with source.open() as stream:
        excerpt = ''.join(f'{num}: {line}' for num, line in enumerate(stream, 1)
                          if start <= num <= end)
    assert reason in excerpt
    (logs / f'local-forms-ci-hosted-{job_id}.log').write_text(excerpt)
    hashes[job_id] = hashlib.sha256(source.read_bytes()).hexdigest()

sources = ('js/scripts/run-browser-checks.mjs', 'js/tests/helpers/e2e-assignment-image.mjs')
bundle(root, [
    *sources,
    'js/scripts/browser-checks.json',
    'js/tests/e2e-forms-reader-browser.mjs',
    'js/tests/ci-contracts.test.js',
    'package.json',
    'docs/case-studies/issue-56/ci-rolling-and-forms-followup.md',
    'experiments/issue-56/collect-ci-forms-isolation.py',
    *evidence_logs(root, 'local-forms-ci'),
], 'docs/case-studies/issue-56/data/ci-forms-isolation.tar.gz', {
    'hosted_head': 'bfe7756a2da0daf6ebc092ec5201394ab33ee29a',
    'hosted_log_sha256': hashes,
    'browser_checks': {'chromium': 3, 'webkit': 3},
    'group_deadline_changed': False,
}, 'issue-56-no-screenshots/*.png', before=dict.fromkeys(sources, 'bfe7756a'))
