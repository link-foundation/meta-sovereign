"""Preserve the hosted browser registry mismatch and corrected contract."""

from pathlib import Path
import subprocess

from evidence_bundle import write_entries_archive

root = Path(__file__).resolve().parents[2]
test = 'js/tests/ci-browser-shards.test.js'
head = '76de0f63a554f9f78eeee72c3f30ac9642a0c024'
entries = {
    f'hosted/{test}': subprocess.check_output(['git', 'show', f'{head}:{test}'], cwd=root),
    test: (root / test).read_bytes(),
    str(Path(__file__).relative_to(root)): Path(__file__).read_bytes(),
}
for name, markers in {
    'hosted-76de0f63-144708832227.log': ('+   \'verifyVacancySearchBackoff\'', 'fail 1'),
    'local-vacancy-backoff-registry-parent.log': ("+   'verifyVacancySearchBackoff'", 'fail 1'),
    'local-vacancy-backoff-registry-fixed.log': ('pass 15', 'fail 0'),
}.items():
    path = f'ci-logs/{name}'
    entries[path] = (root / path).read_bytes()
    assert all(marker.encode() in entries[path] for marker in markers), path

write_entries_archive(
    root / 'docs/case-studies/issue-56/data/vacancy-backoff-registry.tar.gz', entries, 3,
)
