"""Verify and archive the vacancy search hydration regression."""
import hashlib
import json

from evidence_bundle import bundle, evidence_context, evidence_logs


prefix = 'search-hydration'
root, logs, read = evidence_context(__file__, prefix)
parent = 'cb0394c38728c39b85d338df169fba8a094b1cbd'
assert 'fail 3' in read('parent-node')
assert all(fragment in read('parent-chromium') for fragment in
           ('jobs-search-unavailable', 'ERR_ASSERTION'))
assert 'pass 50' in read('node') and 'fail 0' in read('node')
assert '50 passed | 0 failed' in read('deno')
assert '50 pass' in read('bun') and '0 fail' in read('bun')
assert all(not read(name).strip() for name in ('lint', 'diff'))
assert 'All matched files use Prettier code style!' in read('format')
chromium = json.loads(read('chromium').splitlines()[-1])
assert chromium == dict(cases=5, opens=6, providerClicks=0, pageErrors=[])
mobile = json.loads((logs / f'{prefix}-mcp.json').read_text())
assert mobile['referenceStatus'] == 200 and mobile['fits']
assert mobile['reads'] == [[0, 2], [0, 1]]
assert mobile['closed'] and mobile['providerClicks'] == 0
assert not (mobile['errors'] or mobile['pageErrors'] or mobile['liveProvider'])
closure = json.loads(read('mcp-server').splitlines()[-1])
assert closure['resourcesClosed'] and closure['navigation'] == mobile['navigation']
reference = hashlib.sha256((logs / f'{prefix}-reference.log').read_bytes()).hexdigest()
assert reference == '867aa8f4238e435d2bb4b54692d2818eb302c37780faf7c4202708a3d589ab85'

sources = [
    'js/src/jobs/read-search.js',
    'js/src/assignments/vacancy-loading.js',
    'js/tests/vacancy-search.test.js',
    'js/tests/vacancy-loading-bounds.test.js',
    'js/tests/vacancy-loading.test.js',
    'js/tests/hh-discovery-boundaries.test.js',
    'js/tests/helpers/e2e-vacancies.mjs',
    'experiments/issue-56/vacancy-browser-fixture.mjs',
    'experiments/issue-56/search-hydration-browser.mjs',
    'experiments/issue-56/search-hydration-mcp-server.mjs',
    'experiments/issue-56/collect-search-hydration.py',
    'docs/case-studies/issue-56/vacancy-search-hydration.md',
]
screenshots = 'issue-56-search-hydration/*.png'
sources += [str(path.relative_to(root)) for path in
            sorted((root / 'docs/screenshots').glob(screenshots))]
sources += evidence_logs(root, prefix)
bundle(root, sources, 'docs/case-studies/issue-56/data/vacancy-search-hydration.tar.gz',
       dict(parent=parent, parentFailures=3, focusedChecksPerRuntime=50,
            chromium=chromium, mobile=mobile, referenceSha256=reference,
            acceptedInventoryRows=[]), screenshots,
       before={name: parent for name in sources[:2]})
