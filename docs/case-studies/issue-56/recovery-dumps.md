# Independent recovery dumps

Issue 56 asks for regular text **and** binary Links Notation dumps alongside link-cli storage. Existing `.msbk` archives stream the text log through gzip and authenticated frames; the binary database snapshot is not an independent recovery export. A regression requesting both formats originally returned no recovery files (`recovery-before.log`).

The file-backed JavaScript server creates both dumps alongside its archive by default, every 24 hours, retaining three copies of each format. The first automatic run follows the chosen interval. `makeBackup` accepts `recoveryFormats: ['text', 'binary']`; its library default remains archive-only for existing callers. It first writes and verifies the existing archive, then streams both independent dumps from that same immutable recovery point. Neither path queries the whole live database when a log exists. Each file is written privately through a temporary file, fsynced, renamed and read back completely. A failed pair is removed; earlier recovery points remain. Existing encrypted archives and legacy JSON restore stay available.

Raw dumps always exclude `secret:*` records, including secret tombstones. An encrypted archive remains necessary to recover credentials. They can still contain private messages and should be stored privately. A SHA-256 detects damage; it does not authenticate an attacker-controlled file.

## File model

Text starts with `MSDUMP1T` and a newline, then one `text/lino-line` object per line. Binary starts with `MSDUMP1B` and a newline, then repeated four-byte big-endian lengths and published `application/lino-binary` typed-object packets. Packets are bounded at 4 MiB; a larger declared length is rejected before payload allocation. Each representation uses the same model:

- First: `{ kind: 'manifest', format: 'meta-sovereign-recovery', version: 1, createdAt, schema, secrets: 'excluded' }`.
- Records: `{ kind: 'record', value: <original link or tombstone> }`.
- Last: `{ kind: 'end', lines, secretsExcluded, sha256 }`.

The hash covers the magic and every encoded packet before the end packet, including binary length prefixes or text newlines. Truncation, trailing data, malformed records, unknown versions and mismatched hashes fail verification. Readers retain only a bounded packet and stream buffer.

Both formats use the existing checked-before-write restore path, ordered replay, tombstones, batches and schema compatibility checks. Folder replacement also preserves existing secrets and keeps the replaced log; its binary snapshot is rebuilt. Retention is separate for each format and removes older points only after the newest file of that format verifies.

Recovery encoding preserves the storage codec's `undefined`, `NaN` and infinity values. Reusing the network encoder initially normalized those values and lost fields; the extended restore regression fails against that implementation (`recovery-types-before.log`). The shared encoder now exposes lossless Lino value encoding separately, while HTTP retains its established normalization. Both dump formats pass exact-value comparison after restore, including large Number values.

## Configuration and control surfaces

The Backup page exposes interval, retention and independent text/binary choices. Zero hours disables automatic backups; zero retained copies keeps all; unchecking both formats retains archive-only operation. Settings are stored as `config:recovery` and survive restart. Saving waits for any previous backup to finish before replacing its timer. A failed persistence write leaves the old schedule running. Explicit startup options override saved settings, which otherwise override environment/default values. Intervals are bounded by the JavaScript timer limit (596 hours); retention is an integer from zero to 10,000.

CLI examples (use a separate store or stop its writer before changing configuration):

```sh
meta-sovereign backup-config --store=./store --interval-hours=24 --keep=3 --formats=text,binary
meta-sovereign backup --store=./store --archive=./archives
meta-sovereign restore --store=./recovered --file=./archives/recovery-EXAMPLE.lino.bin --replace
meta-sovereign serve --store=./store --backup-interval-hours=12 --backup-keep=5 --recovery-formats=text,binary
```

`backup-config` without updates reads the settings. `--formats=none` selects archive-only operation. One-off backups use the saved format/retention choices unless overridden. `restore` supports either dump or an existing archive; `--passphrase` supports encrypted archives. Merge restore closes its owned store before returning, and folder replacement requires exclusive ownership.

The API uses the production Lino transport: `GET /api/backups/settings` reads capabilities/settings; `POST` saves `{ intervalHours, keep, formats }`. `POST /api/backups` creates the archive and selected dumps, returning filenames, formats, counts, secret policy and hashes. `GET /api/backups` identifies each file's format. `POST /api/backups/restore` accepts its filename and optional archive passphrase. Invalid settings fail before changing the schedule. File paths remain server-side. `MS_BACKUP_INTERVAL_HOURS`, `MS_BACKUP_KEEP` and `MS_RECOVERY_FORMATS` configure defaults.

The page uses shared loading/retry behavior, preserves server failure messages and reports success only after a confirmed result. Restore requires confirmation and explains that matching IDs are overwritten. A browser-only server without a configured archive folder reports recovery unavailable and hides disk operations. Narrow screens wrap long filenames. The screenshots show the previous page and new controls against the same isolated backend/recovery files, plus the final 390-pixel mobile layout; no provider account or running user application is involved.

## Save a recovery point on the current device

Open Backup on a connected file-backed server, create a recovery point and choose **Download** on either Lino dump. The browser reports that the download started. The iOS and Android shells pass the bytes to the system document picker and report its save or cancel outcome. The app offers downloads up to the device bridge's 64 MiB limit plus its existing overhead allowance. Larger files remain accessible through the server's archive folder. To recover the downloaded point elsewhere, run the CLI restore command above on the downloaded filename.

`GET /api/backups/file?file=…` streams an independent recovery dump with a private, non-cacheable response. `HEAD` returns the file metadata. The route requires the existing workspace access and app-origin checks, verifies the filename and checks the open file's type and identity before streaming. Both formats keep their original bytes and filename. The full archive keeps its existing restore action.

The [before](../../screenshots/issue-56-backup-download/before.png) and [after](../../screenshots/issue-56-backup-download/after.png) captures use the same test and 390-pixel viewport, substituting the parent bundle for the first run. Chromium and WebKit download both files and recover the original note into fresh stores. The browser regression also checks [the download receipt](../../screenshots/issue-56-backup-download/receipt.png) and a missing-file failure. A separate Playwright run confirms the browser download and checks save, cancel and byte integrity through a simulated native bridge. [Focused logs](data/backup-download.tar.gz) include the parent failure, both browser runs and the Node and Deno tests. Saving a recovery dump on a physical iPhone still requires verification.

## Restore a saved dump to a connected workspace

Connect to the intended workspace, open **Backup** and choose **Restore from device**. Select a text or binary Lino recovery dump. The confirmation shows the selected filename and the exact server address and explains that matching records will be replaced. Canceling leaves the file on the device. A confirmed restore merges the verified records into that workspace and preserves unrelated records.

The app checks `GET /api/archive/upload?source=recovery-dump` for `recoveryRestore: 1` before offering the picker and again before uploading. The confirmation binds the request to that server origin. POST streams the selected file privately using the existing archive upload path. The file's Lino header and full contents are checked before restore writes records. The staging file is removed after the attempt. The result is a Lino receipt with the format and restored record count. The existing CLI command above accepts the same file against a store folder owned by the CLI.

The [before](../../screenshots/issue-56-backup-upload/before.png) and [after](../../screenshots/issue-56-backup-upload/after.png) comparison shows the new picker action at 390 pixels. The browser regression verifies the [confirmation](../../screenshots/issue-56-backup-upload/confirm.png), a canceled attempt with no upload, one exact upload and verified restore for each format, and a truncated dump that leaves the target unchanged. It also checks the [receipt](../../screenshots/issue-56-backup-upload/receipt.png) and an older server without the capability. Independent Playwright uses the actual file input and checks the isolated workspace's restored note. [Focused logs](data/backup-upload.tar.gz) include the parent failure, Chromium and WebKit runs, and the Node and Deno tests. Device-picker verification on physical iOS hardware remains open.

## Save browser records without a server

Open **Backup** in browser-only mode and choose **Text Lino dump** or
**Binary Lino dump** under **Save a local recovery dump**. The download uses
the current account's local links, including causal deletions, and excludes
secret records, server-only data and separately saved files. Use the same
connected-workspace picker or CLI command to recover the file elsewhere.
Each download uses the device file limit and the same packet encoder and
SHA-256 scope as server dumps. Automatic scheduling remains a server
capability. A browser working on a scratch copy because its durable store
uses a newer schema offers no local dump.

The [before](../../screenshots/issue-56-backup-local/before.png) and
[after](../../screenshots/issue-56-backup-local/after.png) captures use
the same offline fixture and 390-pixel viewport. Chromium and Ubuntu 26.04
WebKit restored both downloads into clean stores and verified the note,
causal deletion and secret exclusion. The browser reports the download
handoff and made zero requests to server backup endpoints. Independent
Playwright downloaded the binary file at phone width and recovered the
seeded note in a separate store. [Download receipt](../../screenshots/issue-56-backup-local/receipt.png) ·
[Focused logs](data/backup-local.tar.gz)

## Restore a recovery dump into a browser-only installation

Open **Backup**, choose **Restore from device**, select a text or binary Lino
dump and confirm the local destination. The app checks the complete file
and its SHA-256 digest before writing. It migrates older records and uses
the current account's durable store to merge matching records. Causal
deletions and newer local changes are preserved. The receipt counts changes
that reached the durable store. The browser refuses records with values its
store cannot represent and dumps from a newer schema.

The [before](../../screenshots/issue-56-backup-local-restore/before.png)
and [after](../../screenshots/issue-56-backup-local-restore/after.png)
captures show the same offline fixture at 390 pixels. The automated test
checks the [confirmation](../../screenshots/issue-56-backup-local-restore/confirm.png),
cancel, a truncated file and a [saved receipt](../../screenshots/issue-56-backup-local-restore/receipt.png)
for both formats in Chromium and Ubuntu WebKit. It reads back the note,
causal deletion and existing secret from IndexedDB with zero server
backup requests. The storage regression exercises an intervening write,
an aborted restore, a quota failure and repeat recovery. Independent
Playwright selects a binary file and reads the saved note from IndexedDB.
[Focused logs](data/backup-local-restore.tar.gz)

## Keep a connected recovery dump in the browser

In **Backup**, choose **Copy to this device** on a listed independent Lino
dump. Confirm the filename and exact workspace address. The app reads
the private download, checks the listed length, verifies the complete dump
and merges its records into this installation's durable browser store. The
receipt counts changes saved on this device. The operation reads the source
workspace and leaves unrelated records and existing local secrets in place.
The action is available for the primary account with a writable local store
and independent dumps within the device restore limit of 64 MiB and 2,048
records. The app verifies the record count before writing. Archive media
can be placed independently from [Settings](archive-device-copy.md).

The 390-pixel [before](../../screenshots/issue-56-backup-connected-copy/before.png)
and [after](../../screenshots/issue-56-backup-connected-copy/after.png) captures
show the additional action. Reproduce the missing action with the parent
bundle, then rerun the same regression with the current bundle.

```sh
git show 7e410fca:js/src/web/app.min.js > /tmp/backup-copy-parent.js
BACKUP_CONNECTED_COPY_PARENT_BUNDLE=/tmp/backup-copy-parent.js RUN_BROWSER_E2E=1 E2E_BROWSER=chromium node js/tests/e2e-backup-browser.mjs
BACKUP_CONNECTED_COPY_ONLY=1 RUN_BROWSER_E2E=1 E2E_BROWSER=chromium node js/tests/e2e-backup-browser.mjs
```

The complete Backup browser group passes in Chromium and Ubuntu WebKit.
For each format it checks the exact [confirmation](../../screenshots/issue-56-backup-connected-copy/confirm.png),
zero reads on cancel, rejection of a same-length corrupted response,
the durable [receipt](../../screenshots/issue-56-backup-connected-copy/receipt.png),
and readback after blocking the server API and reloading. The source
retains its more recent note. The storage tests refuse a changed server
or local binding, and 35 focused checks pass in each of Node and Deno.
Independent Playwright verifies the binary copy and reads the saved note
from IndexedDB after reloading with the API blocked. [Focused logs](data/backup-connected-copy.tar.gz)
(SHA-256 `2202fc293ad3ae44c51cbadb351690b87e74141dbd8028655a1271a491745d19`).

## Focused evidence

`js/tests/backup-recovery.test.js` covers independently restoring both formats, Unicode/nested values/large numeric types/nonfinite values/undefined, secret exclusion from encrypted source archives, corruption without target mutation, streamed updates and tombstones without a live-store query, bounded malicious lengths, failed-pair cleanup, per-format retention and atomic folder replacement with local secrets preserved. The initial regression fails before implementation; all seven cases pass afterward. Existing plain, encrypted and legacy restore checks also exercise the shared stream-reader refactor.

`js/tests/recovery-controls.test.js` exercises the actual binary Lino API, settings validation, live timer replacement, both scheduled dumps, restart persistence, CLI configuration, backup and both folder/merge restore paths. The exclusive-lock assertion catches the previous CLI merge restore retaining its writer; `experiments/issue-56/reproduce-cli-restore-lifetime.py` reproduces that failure with guaranteed source restoration. Existing nine automatic-backup wiring cases also pass.

`js/tests/e2e-backup-browser.mjs` uses Chromium with actual isolated recovery files: save/reload, create both dumps, confirmation before restore, restored data, failure messages, unavailable capability and mobile overflow. It passes locally and is registered in the existing Chromium/WebKit CI runner. The full runtime and large-store coverage remains in CI. Focused logs are preserved in `data/recovery-controls.tar.gz` with a verified hash manifest.

## Current link-cli interoperability

The [C# link-cli 5.6.0 release](https://github.com/link-foundation/link-cli/releases/tag/csharp-v5.6.0) provides the `clink.5.6.0.nupkg` used for these checks. Its SHA-256 matched the published digest `0091ce43c40195a0406e1ee110483829d3065759622c55dd63d6405a17be7922`. Both checks ran with .NET 10.0.12 and temporary stores.

```sh
CLINK_BIN=/absolute/path/to/clink node experiments/issue-56/link-cli-data-archive.mjs
CLINK_BIN=/absolute/path/to/clink node --test --test-concurrency=1 \
  --test-name-pattern='the clink reply store answers exactly like' js/tests/reply-store-clink.test.js
```

The first check writes through the app's primary store, imports its actual `data.bin` into clink, and exports from the same clink database in a separate process. Both decoded records match exactly, including nested values, Unicode and the synchronization clock. It also opens a fresh app store from each recovery format and reads back the same record and clock. The second check exercises the live clink reply index with learning, difficult strings and reopening. Both passed. The [evidence bundle](data/link-cli-560.tar.gz) contains the output and the release metadata.

The primary app store still writes durably to `data.lino` and uses `data.bin` as a snapshot. The optional reply index uses live clink queries. Primary link-cli database integration remains open under R-AA15. The [Rust link-cli 3.6.2 release](https://github.com/link-foundation/link-cli/releases/tag/rust-v3.6.2) published no GitHub binaries. These runs verified the C# build. Physical mobile recovery verification remains open in [PR 57](https://github.com/link-foundation/meta-sovereign/pull/57).

### Transaction boundaries in the live C# backend

`CLINK_BIN=/absolute/path/to/clink node experiments/issue-56/link-cli-live-transactions.mjs` compares a direct command to the app's existing text wire client against disposable stores. Both use `--commit-mode sync`. Each query creates the same two named links, producing six transition rows. The direct command commits all six rows together. The server commits each row under a separate transaction ID. Both acknowledged links survived abrupt termination of the server and reopened successfully. The final atomic-batch assertion fails on C# 5.6.0 with `6 !== 1`. An independent reproduction using only `clink --connect` observed the same counts.

The upstream CLI selects its command-batch transaction path when no server endpoint is active. The server serializes execution with a store lock, and the decorator commits individual writes when no enclosing transaction exists. A live primary database needs a transaction that covers the record and its synchronization metadata together. The upstream report includes the reproducer, a subprocess workaround for bounded local batches and a proposed request-level transaction with failure rollback. The current app keeps its existing primary store while this is investigated. [Upstream link-cli issue 225](https://github.com/link-foundation/link-cli/issues/225) · [Probe and source evidence](data/link-cli-live-transactions.tar.gz)

`CLINK_BIN=/absolute/path/to/clink node experiments/issue-56/link-cli-repeat-import.mjs` verifies the direct subprocess alternative on C# 5.6.0. Two binary imports into the same database updated one named record and its synchronization clock while retaining an independent record. A third command applied a valid binary update followed by an invalid text import. It exited with status 1 and a fresh binary export showed the previous records and clocks intact. [Focused result](data/link-cli-repeat-import.txt)

Binary input files let the caller pass a batch without putting record bodies in subprocess arguments. A production backend still needs to preserve the app's atomic write and handoff contract, migrate existing stores, and verify process overhead and journal growth under representative workloads.

The same live-transaction probe against the available Rust link-cli 3.5.2
binary also records one local transaction and six live transactions. Both
acknowledged links survive abrupt termination. The published Rust 3.6.2
source explicitly skips the local compound transaction when `--serve` is
present. Its server dispatches the request through the session engine. The
3.6.2 GitHub release has no binaries. Verification of that version covers
the published source. [Rust probe output](data/link-cli-rust-live-transactions.txt) · [Rust 3.6.2 transaction code](https://docs.rs/crate/link-cli/3.6.2/source/src/cli_transaction.rs) · [Upstream Rust report](https://github.com/link-foundation/link-cli/issues/226)
