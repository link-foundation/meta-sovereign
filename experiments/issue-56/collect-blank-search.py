"""Verify and archive the vacancy search's same-document reload evidence."""
import json

from evidence_bundle import bundle, evidence_context, evidence_logs


prefix = 'blank-search'
root, logs, read = evidence_context(__file__, prefix)
parent = '0cea1f70628e8db04fea625f95412acc68f1b12a'
before_log = read('before-chromium')
assert 'jobs-search-unavailable' in before_log and 'ERR_ASSERTION' in before_log
actual = before_log.split('actual: [', 1)[1].split('],', 1)[0]
assert actual.count('https://hh.ru/search/vacancy?') == 1
chromium = json.loads(read('after-chromium').splitlines()[-1])
webkit_log = read('after-webkit')
webkit = next(json.loads(line.partition(' ')[2])['result']
              for line in webkit_log.splitlines()
              if '"scenario":"verifyBlankVacancySearch","phase":"passed"' in line)
assert chromium == webkit
assert chromium['reloads'] == 1 and chromium['cards'] == 2
assert chromium['closed'] and chromium['providerClicks'] == 0
assert len(set(chromium['samePageReads'])) == 1
assert 'от 250 000 ₽' in webkit_log
assert 'assignment-input' in read('debug-webkit')
assert 'pass 66' in read('node') and 'fail 0' in read('node')
assert '66 passed | 0 failed' in read('deno')
assert '66 pass' in read('bun') and '0 fail' in read('bun')
mobile = json.loads((logs / f'{prefix}-mcp.json').read_text())
assert mobile['status'] == 200 and mobile['fits'] and mobile['cards'] == 2
assert mobile['closed'] and mobile['providerClicks'] == 0
assert len(mobile['requests'][0]) == 2 and len(set(mobile['requests'][0])) == 1
assert not (mobile['errors'] or mobile['pageErrors'] or mobile['liveProvider'])
closure = json.loads(read('mcp-server').splitlines()[-1])
assert closure['resourcesClosed'] and closure['requests'] == mobile['requests']
assert 'favicon.ico' in read('mcp-console')
assert not read('lint').strip()
assert 'All matched files use Prettier code style!' in read('format')

sources = [
    'js/src/jobs/read-search.js',
    'js/tests/ci-browser-shards.test.js',
    'js/tests/e2e-vacancies-browser.mjs',
    'js/tests/e2e-vacancy-blank-search-browser.mjs',
    'js/scripts/browser-checks.json',
    'package.json',
    'js/tests/hh-discovery-boundaries.test.js',
    'js/tests/helpers/e2e-vacancy-blank-search.mjs',
    'js/tests/helpers/hh-discovery-document.mjs',
    'experiments/issue-56/search-hydration-browser.mjs',
    'experiments/issue-56/search-hydration-mcp-server.mjs',
    'experiments/issue-56/vacancy-browser-fixture.mjs',
    'experiments/issue-56/collect-blank-search.py',
    'docs/case-studies/issue-56/vacancy-search-blank-recovery.md',
]
screenshots = 'issue-56-blank-search/*.png'
sources += [str(path.relative_to(root)) for path in
            sorted((root / 'docs/screenshots').glob(screenshots))]
sources += [name for name in evidence_logs(root, prefix) if '-write.' not in name]
bundle(root, sources,
       'docs/case-studies/issue-56/data/vacancy-search-blank-recovery.tar.gz',
       dict(parent=parent, publishedRequests=1, focusedChecksPerRuntime=66,
            chromium=chromium, webkit=webkit, mobile=mobile,
            acceptedInventoryRows=[]), screenshots, before={sources[0]: parent})
