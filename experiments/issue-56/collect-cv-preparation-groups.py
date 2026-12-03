"""Verify and archive the reproduced résumé browser registration failure."""
from evidence_bundle import bundle, evidence_context, evidence_logs


prefix = 'cv-shard'
root, logs, read = evidence_context(__file__, prefix)
hosted_log = logs / 'hosted-47deb-144620652171.log'
hosted = hosted_log.read_text().splitlines()
assert 'verifyCvExperienceReview' in hosted[902] and '"phase":"passed"' in hosted[902]
assert 'verifyHhAboutJob' in hosted[903] and '"phase":"started"' in hosted[903]
assert 'ETIMEDOUT' in hosted[904] and '180151ms' in hosted[911]
assert 'cv-translation combines 12 native scenarios' in read('parent-node')
assert 'pass 15' in read('node') and 'fail 0' in read('node')
assert '[e2e-cv-about-and-reports] OK (webkit)' in read('webkit-about')
assert not read('eslint').strip()

parent = 'f4dfead1b7f4244acf98be12d34aab32b4493138'
sources = [
    'js/scripts/browser-checks.json',
    'js/tests/e2e-cv-translation-browser.mjs',
    'package.json',
    'js/scripts/run-browser-checks.mjs',
    'js/tests/ci-browser-shards.test.js',
    'js/tests/e2e-cv-about-and-reports-browser.mjs',
    'js/tests/e2e-cv-experience-preparation-browser.mjs',
    'js/tests/e2e-cv-linkedin-experience-browser.mjs',
    'docs/case-studies/issue-56/ci-cv-preparation-groups.md',
    'experiments/issue-56/collect-cv-preparation-groups.py',
    str(hosted_log.relative_to(root)),
]
sources += evidence_logs(root, prefix)
bundle(root, sources, 'docs/case-studies/issue-56/data/ci-cv-preparation-groups.tar.gz',
       dict(parent=parent, hostedCommit='47deb6cf12bb3954d60bb344d6ac35246cc2e64c',
            hostedRun=47207635205, hostedJob=144620652171, focusedChecks=15,
            browserGroups=4, scenarios=12, groupDeadlineSeconds=180,
            localWebKit=True, hostedHeadVerified=False), 'no-screenshots',
       before={name: parent for name in sources[:3]})
