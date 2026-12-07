"""Verify and archive the finite corpus technology review evidence."""
import json

from evidence_bundle import bundle, evidence_context

prefix = 'local-vacancy-technology-summary'
root, logs, read = evidence_context(__file__, prefix)
assert 'The saved report must contain corpus review counts' in read('node-before')
assert 'Corpus statistics have no combined technology review' in read('chromium-before')
for engine in ('chromium', 'webkit'):
    log = read(f'{engine}-hosted-entry')
    assert f'OK ({engine})' in log
    traces = (json.loads(line.split(' ', 1)[1]) for line in log.splitlines()
              if line.startswith('[browser-scenario] '))
    summary = [trace['result'] for trace in traces
               if trace['scenario'] == 'verifyTechnologySummary'
               and trace['phase'] == 'passed']
    assert summary == [{'cachedVacancies': 2, 'providerReads': 0}]

assert 'pass 18' in read('node') and 'fail 0' in read('node')
assert '18 passed | 0 failed' in read('deno')
assert '18 pass' in read('bun') and '0 fail' in read('bun')
assert not read('diff').strip() and not read('lint').strip()
mcp = json.loads((logs / f'{prefix}-mcp.json').read_text())
assert json.loads(mcp['content'][0]['text'].splitlines()[1]) == {
    'analyses': 1, 'recovered': True, 'similar': True, 'phoneFits': True, 'errors': [],
}
assert json.loads(read('mcp-server').splitlines()[-1]) == {
    'providerReads': 0, 'analyses': 1, 'nativeProviderReads': False,
}

case = 'docs/case-studies/issue-56'
pattern = 'issue-56-vacancy-technology-summary/*.png'
images = sorted((root / 'docs/screenshots').glob(pattern))
assert [image.name for image in images] == ['after.png', 'before.png', 'phone.png']
production = [
    'js/src/jobs/technology-analysis.js',
    'js/src/jobs/technology-result.js',
    'js/src/web/technology-analysis-view.js',
]
earlier = '4172374008963aff90ffd932e1e18e0d44dc6187'
log_names = [
    'node-before', 'chromium-before', 'node', 'deno', 'bun', 'format', 'lint',
    'diff', 'build', 'chromium', 'chromium-hosted-entry', 'webkit-hosted-entry',
    'mcp-server',
]
bundle(root, [
    *production,
    'js/src/jobs/technology-review-summary.js',
    *[str(image.relative_to(root)) for image in images],
    *[f'ci-logs/{prefix}-{name}.log' for name in log_names],
    *[f'ci-logs/{prefix}-{name}.json' for name in ('mcp', 'mcp-console')],
    f'{case}/vacancy-technology-summary.md',
    'js/tests/vacancy-technology-summary.test.js',
    'js/tests/e2e-vacancy-technologies-browser.mjs',
    'js/tests/helpers/e2e-vacancy-technology-summary.mjs',
    'experiments/issue-56/cv-review-mcp-fixture.mjs',
    'experiments/issue-56/vacancy-technology-summary-browser.mjs',
    'experiments/issue-56/vacancy-technology-summary-mcp.mjs',
    'experiments/issue-56/collect-vacancy-technology-summary.py',
], f'{case}/data/vacancy-technology-summary.tar.gz', {
    'earlierSource': earlier,
    'authenticatedProvider': False,
    'cachedVacancies': 2,
    'runtimePasses': {'node': 18, 'deno': 18, 'bun': 18},
}, pattern, before=dict.fromkeys(production, earlier))
