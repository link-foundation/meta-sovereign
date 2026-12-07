# Keep the résumé browser scenarios inside their execution budgets

The [macOS WebKit shard 3 job](https://github.com/link-foundation/meta-sovereign/actions/runs/47207635205/job/144620652171)
on `47deb6cf` reached the 180-second browser process deadline. The job log
records eight successful scenarios through line 903. The first HeadHunter
About review starts on line 904 and the process times out on lines 905–913.
The preceding LinkedIn experience scenario used 60.1 seconds and the local
experience review used 28.5 seconds. The About review had been running for
approximately eight seconds when the shared budget ended.

The mandatory browser registry now runs four groups with separate process
budgets. The existing translation group includes document and HeadHunter
acquisition coverage. LinkedIn experience has its own process. Experience
plan preparation and About edits with formal reports have separate groups.
The existing shard assignments stay in place, each group keeps the same
three-minute limit, and all 12 scenarios still run on both mandatory engines.

The [registry regression](../../../js/tests/ci-browser-shards.test.js)
fails against the previous registration with 12 native scenarios in one
process. All 15 focused registry checks pass after the split. The new
About and reports group also passes all four cases on local Linux WebKit,
including the interrupted HeadHunter About review in 17.4 seconds.
Hosted macOS WebKit verification is still required.

The [source and run archive](data/ci-cv-preparation-groups.tar.gz) and
[hash manifest](data/ci-cv-preparation-groups.tar.sha256.json) preserve the
complete failed job, the parent registry assertion and the corrected
registry and WebKit runs.
