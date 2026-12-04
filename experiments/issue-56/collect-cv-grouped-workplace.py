"""Reproduce the evidence bundle for grouped and résumé-context workplace lists."""
import json

from evidence_bundle import bundle, evidence_context

root, _, read = evidence_context(__file__, 'local-cv-grouped')


def results(log):
    return {
        row['scenario']: row['result']
        for line in log.splitlines()
        if line.startswith('[browser-scenario] ')
        for row in [json.loads(line.split(' ', 1)[1])]
        if row['phase'] == 'passed'
    }


changed = ('verifyGroupedPositionIds', 'verifyContextualWorkplaceList')
earlier = results(read('before'))
assert tuple(earlier) == changed
for row in earlier.values():
    assert row['ownerSaves'] == 1 and row['verifiedSaves'] == row['newDocument'] == 0

entries = ('cv-created-workplace-hydrated', 'cv-created-workplace-buttons')
logs = ['before', 'node', 'deno', 'bun', 'format', 'lint', 'diff']
for engine in ('chromium', 'webkit'):
    hydrated_name, buttons_name = (f'{entry}-{engine}' for entry in entries)
    logs += [hydrated_name, buttons_name]
    hydrated, buttons = read(hydrated_name), read(buttons_name)
    assert all(f'OK ({engine})' in log and 'exit 0' in log
               for log in (hydrated, buttons))
    after = results(hydrated)
    assert tuple(after) == (
        'verifyCvHydratedWorkplace', 'refuseSyntheticAdd', 'refuseAmbiguousIds', *changed)
    for name in changed:
        assert after[name] == dict(earlier[name], verifiedSaves=1)
    assert [row['verifiedSaves'] for row in after.values()] == [1, 0, 0, 1, 1]
    assert results(buttons) == {'verifyCvCreatedWorkplaceButtons': {
        'ownerSaves': 1, 'verifiedSaves': 1, 'refusals': 8}}

assert 'pass 42' in read('node') and 'fail 0' in read('node')
assert '42 passed | 0 failed' in read('deno')
assert '42 pass' in read('bun') and '0 fail' in read('bun')
assert not read('diff').strip()

case = 'docs/case-studies/issue-56'
pattern = 'issue-56-cv-workplace-grouped/*.png'
images = sorted((root / 'docs/screenshots').glob(pattern))
assert [image.name for image in images] == [
    'after.png', 'before.png', 'contextual-after.png', 'contextual-before.png']
production = 'js/src/jobs/cv-workplace-created.js'
base = '8a5fd8e0b237306a84ba7dc4f7c3e86115ee0a58'
bundle(root, [
    production,
    *[str(path.relative_to(root)) for path in images],
    *[f'ci-logs/local-cv-grouped-{name}.log' for name in logs],
    f'{case}/cv-grouped-workplace.md',
    'js/tests/e2e-cv-created-workplace-hydrated-browser.mjs',
    'js/tests/helpers/e2e-cv-created-workplace-buttons.mjs',
    'experiments/issue-56/cv-created-workplace-browser-fixture.mjs',
    'experiments/issue-56/cv-created-workplace-fixture.mjs',
    'experiments/issue-56/collect-cv-grouped-workplace.py',
], f'{case}/data/cv-grouped-workplace.tar.gz', {
    'earlierSource': base,
    'authenticatedProvider': False,
    'groupedPositionRefusalsPerEngine': 5,
    'urlRefusalsPerEngine': 3,
    'runtimePasses': {'node': 42, 'deno': 42, 'bun': 42},
}, pattern, before={production: base})
