# Wait for the application receipt after a résumé Save

The [Chromium shard 4 job](https://github.com/link-foundation/meta-sovereign/actions/runs/47370269135/job/145177520143)
at `d6d3c5f1` failed at lines 1422–1445. After reload, the CV editor reported
the owner's Save before the application Close control was enabled.

The CV preparation and application receipts use independent reads. The
focused Chromium scenario reproduced the early assertion by holding the first
application status request during reload. The editor displayed the Save while
the native application window stayed open and Close was unavailable. The test
now checks those states, releases the status request, and waits for the enabled
Close control within the existing deadline. Production behavior is unchanged.

Run the browser scenario against an isolated fixture:

```sh
RUN_BROWSER_E2E=1 node js/tests/e2e-application-bilingual-save-refresh-browser.mjs
```

Chromium verified one owner Save, one fresh export, both paired exports, the
local review approval and zero application actions. The
[archive](data/ci-application-editor-recovery.tar.gz) retains the hosted failure
excerpt, the held-request failure and the passing run.
