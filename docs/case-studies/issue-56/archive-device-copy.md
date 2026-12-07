# Keep a copy of an imported attachment on this device

The owner can keep an individual imported attachment from Chat. The browser streams the file within its recorded size, rejects files over 16 MiB, and verifies the SHA-256 from the archive path. Chat reports **Available offline on this device** after the IndexedDB transaction completes and the saved record can be read. Browser storage is scoped to the current origin and account slot. Browser storage eviction may remove the copy. The control is available when the browser provides IndexedDB and Web Crypto and the app is running outside a server-only workspace.

The kept item uses its local bytes whenever the chat record is available. The production media route still provides the original file. **Remove device copy** deletes only the selected browser record. Unselected items continue to use their existing sources. This verifies selective attachment placement for R-AA21. Transfer between devices and placement in native iPhone caches or downloads remain open.

## Reproduce the change

1. Open a chat with an imported image. The parent revision `0dfd2b0b` offers the server image and has no option to keep a copy.
2. Select **Keep on this device** and wait for the offline receipt. Block the archive media route and reload while serving the app shell and chat records. The selected image loads from a blob URL without requesting its server file. The unselected PDF still offers **Keep on this device**.
3. Restore the route and select **Remove device copy**. The image loads again from the intact server file.

The focused browser scenario in `js/tests/e2e-archive-media-browser.mjs` verifies these steps in Chromium and WebKit. It runs with `ARCHIVE_DEVICE_COPY_ONLY=1 RUN_BROWSER_E2E=1 E2E_BROWSER=chromium node js/tests/e2e-archive-media-browser.mjs`. Set `E2E_BROWSER=webkit` for WebKit. The Node tests in `js/tests/archive-device-copy.test.js` verify exact bytes, integrity rejection, size bounds, cancellation, opaque document copies and local removal.

An isolated Playwright MCP session served the exact parent bundle and the rebuilt app on the same fixture. The parent had no copy control. The new app reloaded with zero archive-media requests and restored the original source after removing the local copy. The WebKit probe also surfaced an IndexedDB Blob write `UnknownError`. The verified version stores typed bytes and creates the Blob on read for playback.

| Before                                                                                             | After                                                                                                                                           |
| -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Imported chat in the parent revision](../../screenshots/issue-56-archive-device-copy/before.png) | ![Imported chat after reload with its device copy and the server media route blocked](../../screenshots/issue-56-archive-device-copy/after.png) |

[Verification archive](data/archive-device-copy.tar.gz) and [SHA-256 manifest](data/archive-device-copy.tar.sha256.json) include the focused test output, screenshots, source snapshots and the WebKit failure trace.

## Keep small previews compact

Open the imported `cat.png` image and keep a device copy. On `961f721d`, the device copy group stretched the one-pixel fixture preview to 320 CSS pixels. The image now sizes independently of the controls and retains its 10rem minimum preview width wherever the bubble has enough space.

The focused archive device copy scenario reproduced the failure at 20rem in Chromium. With the CSS fix the same regression assertion passed in Chromium and WebKit, along with saving, disconnected media reload and local-only removal. Playwright MCP measured a 160-pixel preview in both the desktop view and a 390-pixel viewport.

| Before                                                                                                          | After                                                                                                        | Narrow viewport                                                                                              |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| ![Small preview stretched to the group width](../../screenshots/issue-56-archive-device-copy-sizing/before.png) | ![Compact preview with local-copy controls](../../screenshots/issue-56-archive-device-copy-sizing/after.png) | ![Compact preview in a 390-pixel viewport](../../screenshots/issue-56-archive-device-copy-sizing/mobile.png) |

## Recover saved files without chat history

On `b3e90a41`, the device kept the attachment bytes but its controls lived in the chat record. An owner reopening the app without that history could not find the saved file. Settings now includes **Files on this device** for the current browser origin and account slot.

1. Keep a copy of `cat.png` in the imported chat. Block the server API while leaving the app shell available.
2. Reload directly into Settings, select **Manage saved files**, then **Download**. The download keeps the original filename and exact bytes.
3. Cancel a removal to keep the copy. Confirm a second removal to delete it from this device. Restore the API and reopen Chat to confirm that the original server file is still available.

The browser regression failed on the parent because Settings had no saved-file control. The same test passed in Chromium and WebKit, including the download hash and removal checks. Playwright MCP also checked the 390-pixel layout, 25 files on the first page, two on the next page, a legacy copy without filename metadata, and an empty catalog in another account slot. The catalog reads keys and small metadata records. It loads attachment bytes on download.

| Before                                                                                 | Offline recovery in Settings                                                                                  | Narrow viewport                                                                                           |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| ![Settings in the parent revision](../../screenshots/issue-56-device-files/before.png) | ![Settings with one saved file and the server unavailable](../../screenshots/issue-56-device-files/after.png) | ![Download and removal controls at a 390-pixel width](../../screenshots/issue-56-device-files/mobile.png) |

[Verification archive](data/device-files.tar.gz) and [SHA-256 manifest](data/device-files.tar.sha256.json) include the focused tests, source snapshots, and screenshots. Device-to-device transfer and physical iPhone cache and download placement remain open.

## Transfer a selected attachment to another installation

Open **Settings → Files on this device → Manage saved files** and select **Export transfer file** next to a saved attachment. Move the resulting `.ms-attachment` file to the destination device using a private transfer method. Open **Manage saved files** on that installation and select **Import transfer files**. The destination shows **Attachment saved on this device** after the IndexedDB write completes. An owner can then download the original filename or read it from the matching archive message when that chat is available. The source copy stays available.

Each package carries a single selected attachment of up to 16 MiB. The import validates the version, archive path, exact size and SHA-256 before writing to the destination's current origin and account slot. A malformed or changed transfer leaves existing copies intact. The transfer contains the original attachment bytes and its filename, so handle the package with the same care as the original file. This exercises deliberate placement between app installations. Automatic placement of all caches and native iPhone file movement still require verification.

The parent regression on `112c1f12` showed that Settings could download the original file but offered no export that could be restored into the archive library. Both Chromium and WebKit verify a second isolated context, blocked API calls, persistence after reload and the original file's exact SHA-256. The 390-pixel Playwright MCP run also checks that a malformed transfer leaves the restored entry available.

| Before                                                                                               | Export                                                                                                  | Restored                                                                                                   |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| ![Saved file controls in the parent revision](../../screenshots/issue-56-device-transfer/before.png) | ![Transfer export control for the selected file](../../screenshots/issue-56-device-transfer/export.png) | ![Offline import receipt and restored attachment](../../screenshots/issue-56-device-transfer/restored.png) |

[Verification archive](data/device-transfer.tar.gz) and [SHA-256 manifest](data/device-transfer.tar.sha256.json) include the parent regression, browser logs and screenshots. The same source revision also updates the PR to carry one release changeset. [The failing hosted validation](https://github.com/link-foundation/meta-sovereign/actions/runs/47498138575/job/145606070193) reported three files at lines 480–491 of the raw job log. The repository validator passes with the combined minor changeset.

### Restore several transfer files

Select several `.ms-attachment` files in **Import transfer files**. The app
verifies and writes one attachment at a time. If one file is malformed or fails
to save, the app continues with the remaining files. The receipt counts
distinct saved attachments and names the transfer files that failed. It only
counts a saved file after its IndexedDB write completes.

The parent picker only accepted one file. When the Chromium probe dispatched
a three-file selection, the parent read just the first file. The updated
picker accepted the selection, saved the two valid attachments and named the
damaged file. Both Chromium and WebKit verified the two original files by
SHA-256 after reloading the offline destination.

| Before                                                                                                      | After                                                                                                                                 |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| ![Settings only saved the first selected file](../../screenshots/issue-56-device-transfer-batch/before.png) | ![Settings confirms both saved files and identifies the damaged transfer](../../screenshots/issue-56-device-transfer-batch/after.png) |

[Verification archive](data/device-transfer-batch.tar.gz) and [SHA-256 manifest](data/device-transfer-batch.tar.sha256.json).

## Export selected files in one transfer

Open **Settings → Files on this device → Manage saved files**. Select individual files or select the current page. **Export selected files** downloads one `.ms-attachments` file. Import it from the same Settings panel in the destination installation. The existing per-file export and `.ms-attachment` imports also work.

The file contains up to 25 attachments from a single page and permits up to 64 MiB of transfer data. Import checks the file framing before writing and validates each attachment's hash before saving it. A damaged entry is reported by position and the valid entries can still be restored.

The focused Node regression checks the restored bytes, truncation, per-entry damage, cancellation and the entry-count limit. In Chromium, the 390-pixel viewport showed three saved files in the source installation. The existing build had only individual exports. The updated build exported two selections and restored the two named files in a clean browser context with all API requests blocked.

[Before](../../screenshots/issue-56-device-transfer-export/before.png) · [Selected files](../../screenshots/issue-56-device-transfer-export/selected.png) · [Offline restore](../../screenshots/issue-56-device-transfer-export/restored.png)

[Verification archive](data/device-transfer-export.tar.gz) and [SHA-256 manifest](data/device-transfer-export.tar.sha256.json).

## Save an exported attachment from the native shell

The Capacitor 9.1.0 wrappers previously used the browser’s blob download path
for saved attachments. The iOS navigation delegate cancels non-app top-level
URLs, and the Android wrapper provides no blob-download listener. The generated
projects now register a document export plugin. Settings sends the raw
attachment, single transfer, or selected transfer through the same bridge in
128 KiB chunks. The native wrappers stage one document at a time in the app
cache. Android writes after the document provider returns the selected
destination. iOS presents the system document picker with a copy of the
document. Cancelling leaves the source file available in Settings. Web and
Electron still use the browser download.

The [Playwright fixture](../../../experiments/issue-56/device-native-save-mcp.mjs)
compares both builds with the same simulated iOS bridge. The earlier build
downloads `notes.txt` through Chromium with zero bridge calls. The new build
stages all nine offline bytes, waits for the picker, and releases the controls
when the picker reports cancellation. A second export hands the bridge one
transfer bundle containing exactly the two selected copies. The screenshots show the Settings
controls with a simulated bridge. The Android emulator separately verifies the
system picker. The iOS picker still requires runtime verification.

| Before                                                                                             | While the simulated picker waits                                                                                            | After cancelling                                                                                                 |
| -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| ![Settings after the browser download](../../screenshots/issue-56-native-device-export/before.png) | ![Settings controls disabled during the simulated native save](../../screenshots/issue-56-native-device-export/waiting.png) | ![Settings controls available after cancellation](../../screenshots/issue-56-native-device-export/cancelled.png) |

[Download the fixture result and local test logs](data/native-device-export.tar.gz).

The Android emulator workflow also opens the actual DocumentsUI picker from
the app's WebView and saves a nine-byte transfer to shared storage. It checks
the saved bytes and uploads a screenshot of the picker. The focused test for
the workflow uses a simulated emulator and checks that a mismatched file
fails verification.

The [first hosted readback](https://github.com/link-foundation/meta-sovereign/actions/runs/47511732716/job/145648330481)
launched the actual app, tapped the picker and received a successful write
receipt. The file comparison failed at line 1827 of the job log. A fixture
reproduces that error by saving in Downloads and returning a missing-file
message with a successful status from `adb exec-out`. The updated probe
uses the [ADB shell protocol](https://android.googlesource.com/platform/packages/modules/adb/+/refs/heads/main/client/commandline.cpp)
without a pseudo-terminal, preserving both the remote exit status and the
binary bytes. It checks both folders and identifies the matched directory.

[Hosted failure excerpt and focused readback regressions](data/android-picker-readback.tar.gz).

On `d4f64cda`, the [hosted Android emulator](https://github.com/link-foundation/meta-sovereign/actions/runs/47513028888/job/145652392152)
opened the picker in Downloads, saved the transfer and read back all nine bytes.
The [verification archive](data/android-picker-hosted.tar.gz) contains the
hosted log excerpt, the picker capture and focused Bun and Deno results.

![Android system picker ready to save the transfer to Downloads](../../screenshots/issue-56-native-device-export/hosted-android-picker.png)

The [hosted iOS simulator](https://github.com/link-foundation/meta-sovereign/actions/runs/47511732716/job/145648330520)
compiled and launched the app with the native plugin. It captured the startup
screen. That run covered startup.

The [iPhone simulator fixture](../../../experiments/issue-56/ios-document-picker)
adds a UI test on the generated Capacitor project after the normal startup
check. The test cancels and then saves the same nine-byte transfer through
Files. The runner compares the file in the fixture app's Documents folder
and retains the XCTest result with the picker screenshot. A local probe
verified that the runner rejects truncated bytes, reports a failed XCTest
command and restores the original project and assets after each result. The
test still needs a successful hosted simulator run.

The [first hosted XCTest build](https://github.com/link-foundation/meta-sovereign/actions/runs/47515666484/job/145660534641)
launched the normal app and then failed before XCTest started. The generated
test target had no `PRODUCT_NAME`, so Xcode produced empty runner and bundle
names. The fixture now sets the test product name explicitly. A local check
confirmed that both Debug and Release produce the named runner and bundle.

The [next hosted test](https://github.com/link-foundation/meta-sovereign/actions/runs/47517122349/job/145665052028)
received the cancellation receipt and opened Files again. Files opened
directly in the fixture app's Documents folder, so the test timed out while
looking for Browse. The accessibility recording shows the folder title,
the Save button and the expected filename. The test now checks the
current folder before navigating. It also reopens the saved transfer through
the WebView file input and checks the filename and exact bytes.

![Files already open in the fixture app's Documents folder with Save available](../../screenshots/issue-56-native-device-export/hosted-ios-folder-before.png)

[Hosted failure evidence](data/ios-picker-folder.tar.gz) · [SHA-256 manifest](data/ios-picker-folder.tar.sha256.json).

### Distinguish saving from reopening on iOS

The [next hosted test](https://github.com/link-foundation/meta-sovereign/actions/runs/47519147422/job/145671341740)
tapped Save and received the app's `Document saved` receipt. After reopening
Files from the WebView, XCTest saw `Folder is Empty` in the fixture's Documents
folder and a disabled Open button. The earlier runner exited on the XCTest
failure before checking bytes on disk, so the receipt alone cannot establish
that the destination contains the file.

The runner now compares the destination bytes even when XCTest fails and
preserves the XCTest status. The test also confirms the selection with Open
when the multi-file picker presents that control. A focused shell probe
preserved exit 65 when the bytes matched, rejected truncated bytes and
accepted a successful XCTest run with all nine bytes. Hosted verification
then confirmed that Save wrote all nine bytes at the expected Documents path
even though XCTest could not find the file when reopening it. Reopening in
the system picker remains open.
[Hosted iOS byte check](https://github.com/link-foundation/meta-sovereign/actions/runs/47522584941/job/145682012556#step:11:4356).

The iOS build now exports the `.ms-attachment` and `.ms-attachments`
document types so Files can identify them during import. Each type declares
its own filename extension and MIME type and conforms to `public.data` and
`public.content`. The mobile wrapper regression failed on the missing
declaration, then passed with both types and the custom declaration preserved
across repeated syncs. A plist parser also verified the output from the
locked Capacitor template and from a project with an empty type array.
The hosted build checks both identifiers in the packaged app.
[Apple's document type guide](https://developer.apple.com/documentation/uniformtypeidentifiers/defining-file-and-data-types-for-your-app).
[Hosted export and focused type checks](data/ios-files-types.tar.gz) · [SHA-256 manifest](data/ios-files-types.tar.sha256.json).

The [next packaged iOS build](https://github.com/link-foundation/meta-sovereign/actions/runs/47524290490/job/145687199688#step:11:4668)
had both declarations and again saved exactly nine bytes. XCTest still could
not find the file in the import picker. After a filtered lookup fails, the
test now captures its accessibility hierarchy, dismisses the picker and
reopens the same folder without a file type filter. It captures the second
picker and retains the original test failure even when the comparison can
read the file. The focused browser check exercised the comparison control and
validated all nine reopened bytes.
[Hosted failure excerpt and browser check](data/ios-files-filter-check.tar.gz) · [SHA-256 manifest](data/ios-files-filter-check.tar.sha256.json).

On the next hosted run, the filtered picker showed an empty Documents
folder. The unfiltered picker opened in On My iPhone, where the Meta
Sovereign folder reported one item. XCTest tapped the folder's text and
stayed in its parent. The unfiltered test result therefore leaves the file's
visibility inside that folder unverified. The runner independently confirmed
that Documents contained all nine bytes. The next test targets the folder
icon and checks the navigation title before looking for the file.
[Hosted iOS comparison](https://github.com/link-foundation/meta-sovereign/actions/runs/47526547205/job/145694249748#step:11:4290).

That run also reported a simulator data migration failure. The smoke runner
now prefers a standard iPhone on a general iOS runtime when available and
logs its choice. A focused launcher probe reproduces the previous selection
when a standard iPhone is available and verifies selection, fallback and
cleanup after the change. Hosted confirmation is still required.
[Comparison screenshot, hierarchies and launcher probe](data/ios-files-folder-comparison.tar.gz) · [SHA-256 manifest](data/ios-files-folder-comparison.tar.sha256.json).

![The unfiltered picker stays in On My iPhone, where the Meta Sovereign folder shows one item](../../screenshots/issue-56-native-device-export/hosted-ios-unfiltered-parent.png)

![The iOS Files import picker shows an empty fixture directory with Open disabled](../../screenshots/issue-56-native-device-export/hosted-ios-import-before.png)

[Hosted XCTest artifact](https://github.com/link-foundation/meta-sovereign/actions/runs/47519147422/artifacts/15933642725) · [Archived evidence](data/ios-picker-reopen.tar.gz) · [SHA-256 manifest](data/ios-picker-reopen.tar.sha256.json).

The next hosted run selected an iPhone 17 on iOS 27.2 and reached the export
fixture. Its accessibility tree placed the Export control at y=9 under the
102-point top system area. The screen recording shows the controls underneath
the status bar. XCTest attempted Export, Files never opened and the fixture
created no file. The fixture now adds top padding below that area. The focused
Playwright probe represents the observed system area with a hit-test overlay.
All three buttons were covered before the change and reachable afterward.
The next simulator run must verify the actual tap and the Files round trip.
[Hosted job](https://github.com/link-foundation/meta-sovereign/actions/runs/47528438564/job/145700074443#step:11:4597) · [XCTest artifact](https://github.com/link-foundation/meta-sovereign/actions/runs/47528438564/artifacts/15936931515) · [Archived evidence](data/ios-fixture-status-area.tar.gz) · [SHA-256 manifest](data/ios-fixture-status-area.tar.sha256.json).

![Hosted iPhone fixture controls under the status bar before the fix](../../screenshots/issue-56-native-device-export/hosted-ios-fixture-before.png)

![Fixture controls below the simulated system area after the fix](../../screenshots/issue-56-native-device-export/mcp-ios-fixture-layout-after.png)

The next [hosted iPhone run](https://github.com/link-foundation/meta-sovereign/actions/runs/47529998418/job/145704814475#step:11:4210)
captured the normal app startup, then saw a blank WebView after XCTest
reopened the app. At 27.70 seconds, the test recording shows only the system
status area. The accessibility hierarchy contains no fixture controls, so
the test could not reach the Files picker. The evidence leaves the cause
of the blank WebView open.

The launcher now uninstalls the normal build before installing the picker
fixture on the disposable simulator. The fixture checks its installed HTML
against the source and records recent app and WebKit messages if XCTest
fails. Focused shell checks reproduce the previous launcher sequence, verify
the fresh-container sequence, reject an unexpected installed page and retain
the original XCTest status. The next hosted run still needs to confirm the
fixture startup and Files round trip.

![Hosted XCTest opened a blank iPhone WebView before the Files picker](../../screenshots/issue-56-native-device-export/hosted-ios-fixture-blank.png)

[Normal app launch artifact](https://github.com/link-foundation/meta-sovereign/actions/runs/47529998418/artifacts/15938195679) · [XCTest result](https://github.com/link-foundation/meta-sovereign/actions/runs/47529998418/artifacts/15937671754) · [Archived evidence](data/ios-fresh-container.tar.gz) · [SHA-256 manifest](data/ios-fresh-container.tar.sha256.json).

### Keep the iPhone app header below the status bar

The normal app launch also showed the offline label and header controls
blurred under the system status bar. The Capacitor 9 SwiftUI template extends
its WebView past every safe-area edge. Mobile sync now keeps the WebView
inside the top and side edges and still extends it at the bottom.

The mobile wrapper regression detects the original modifier and verifies
that a repeated sync leaves the updated Swift source intact. The same
change was applied to the locked template and parsed with Swift. The
hosted launch screenshot is needed to verify the final layout on iOS.
[SwiftUI safe-area documentation](<https://developer.apple.com/documentation/swiftui/view/ignoressafearea(_:edges:)>).

![The iPhone status bar covers the normal app header before the fix](../../screenshots/issue-56-native-device-export/hosted-ios-app-header-before.png)

### Keep the mobile checks portable

The [macOS Deno shard](https://github.com/link-foundation/meta-sovereign/actions/runs/47519147394/job/145675277858) and
[macOS Node shard](https://github.com/link-foundation/meta-sovereign/actions/runs/47519147394/job/145675277356)
both failed the desktop FPM assertion after the iOS simulator job added its
pinned `xcodeproj` gem. The assertion looked for any `gem install` in the
workflow. It now checks commands in the desktop build job. All 20 desktop
packaging tests passed locally under Node, and the focused assertion passed
under Deno.

The [Windows Node shard](https://github.com/link-foundation/meta-sovereign/actions/runs/47519147394/job/145675277771)
failed the Android plugin package assertion because the checkout used CRLF
line endings in the copied Java template. The test now compares the complete
first line with the configured package declaration. An isolated CRLF fixture
reproduced the failure before the fix. CRLF and LF fixtures both pass.

[Hosted failure excerpts and focused checks](data/mobile-test-portability.tar.gz) ·
[SHA-256 manifest](data/mobile-test-portability.tar.sha256.json).

### Keep the files from selected messages

Open an imported conversation, choose **Select** from a message menu, and
select two messages with files. The selection bar now offers **Keep files**
with the number of eligible files. The same action is available on imported
conversations in Operator. Its confirmation lists the scope and leaves the
selection available after closing. Keeping a file in Operator does not
acknowledge the unread card.

The action admits up to 25 distinct attachments and 64 MiB total per
selection, with a 16 MiB limit per file. It reuses the attachment's recorded
size, digest and account-scoped device store. Cancel stops further work and
keeps copies already committed. A failed file produces a partial receipt,
and running the action again skips copies already committed on this device.
The same conversation shows the saved copy immediately.

The phone regression selects the PNG and PDF, cancels once, refuses the PDF
on the first attempt, then retries. It verifies the receipts of one saved and
one failed, then two saved and zero failed. The only file fetches are the PNG,
the failed PDF and the retried PDF. After reload, both files come from the
device store with the server media route blocked. The unselected text file
stays available to select, and missing media retains its existing label.
The previous app fails when the regression looks for **Keep files**.

All nine focused storage tests pass in Node and Deno. The new Chat
and Operator checks pass in Chromium and Ubuntu 26.04 WebKit. The full
archive-media fixture also passes in WebKit. An independent Playwright
Chromium session verifies that Escape closes only the confirmation,
the phone content fits 390 pixels, and both files reopen without a
server media request. [Archived regression and browser logs](data/archive-selection.tar.gz).

| Before                                                                                                      | After                                                                                                     |
| ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| ![Two selected messages with the original toolbar](../../screenshots/issue-56-archive-selection/before.png) | ![The selection toolbar offers to keep two files](../../screenshots/issue-56-archive-selection/after.png) |

![Phone receipt confirms both selected files are available offline](../../screenshots/issue-56-archive-selection/receipt.png)

Telegram Web A keeps download and selection as explicit message actions. T3
Code keeps dialog headings and actions in consistent positions at narrow
widths. This app uses the existing Chat and Operator selection and modal
controls. [Telegram Web A message menu](https://github.com/Ajaxy/telegram-tt/blob/6002824b6532f3d913997ce496d9ab5f9b86bc22/src/components/middle/message/MessageContextMenu.tsx#L593-L599) ·
[T3 Code dialog](https://github.com/pingdotgg/t3code/blob/08a463e29976617134de01e9341f898bc881d0eb/apps/web/src/components/ui/dialog.tsx#L135-L177).

This workflow covers user-selected archived attachments in browser storage.
Full placement and automatic transfer of caches and downloads to a physical
iPhone remain open under R-AA21.

### Restore copies to a data server

In **Settings → Files on this device**, select saved files and choose
**Copy to server**. The confirmation shows the exact connected server address
and selected file count. Closing it retains the selection. The progress can
be canceled and a completed request reports how many files are available at
the destination. An interrupted request whose outcome is unknown can be
retried. Confirmed restores retain the original local copies.

The action is available on data servers that advertise attachment restore for
the app's primary workspace. The browser checks the chosen origin again
before it sends any bytes and refuses redirects. Files are limited to 16 MiB
each and up to 25 files and 64 MiB per transfer. The server verifies each
SHA-256 digest and writes to its existing content-addressed media store.
It reuses valid bytes already present and keeps independently verified files
when another entry fails. The operation copies attachment bytes for use by
existing message records.

A portable `.ms-attachment` or `.ms-attachments` file can also be restored
directly into the selected store:

```sh
meta-sovereign restore --device-attachments --file=selected.ms-attachments --store=./workspace
```

The CLI reports saved and rejected entries and exits nonzero when an entry
fails. Clients can discover capability and upload the same raw transfer at
`/api/archive/upload?source=device-attachments`. The receipt follows the
negotiated text or binary Lino format.

The previous app fails when the regression looks for **Copy to server**.
The updated fixture removes the original server file, confirms HTTP 404,
cancels once with zero uploads, then confirms one upload. It obtains the
original bytes from the server and checks that Settings can still download
the device copy. The workflow passes in Chromium and Ubuntu 26.04 WebKit.
Twenty-two Node and thirteen Deno checks cover file copying, normal archive
uploads, both Lino encodings, partial receipts, retry, and origin changes.
A separate Playwright Chromium run confirms a 390-pixel viewport, the
selection after Escape, the one submitted restore and the retained download.
Its provider-free fixture shows six Telegram API 404s and a CSS deprecation
warning, with zero page exceptions or external requests.
[Archived regression and browser logs](data/archive-server-restore.tar.gz).

| Before                                                                                                                | After                                                                                                                   |
| --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| ![Saved file selected in the previous Settings library](../../screenshots/issue-56-archive-server-restore/before.png) | ![The selected file can be copied to the connected server](../../screenshots/issue-56-archive-server-restore/after.png) |

![Phone confirmation names the exact server address and selected file count](../../screenshots/issue-56-archive-server-restore/confirm.png)

![Phone Settings reports the restored server file and keeps the local download](../../screenshots/issue-56-archive-server-restore/receipt.png)

The Settings library keeps explicit file actions like Telegram's message
menu and uses the application's shared confirmation layout, following T3
Code's conventional title and action placement. [Telegram Web A message menu](https://github.com/Ajaxy/telegram-tt/blob/6002824b6532f3d913997ce496d9ab5f9b86bc22/src/components/middle/message/MessageContextMenu.tsx#L593-L599) ·
[T3 Code dialog](https://github.com/pingdotgg/t3code/blob/08a463e29976617134de01e9341f898bc881d0eb/apps/web/src/components/ui/dialog.tsx#L135-L177).

Automatic cache movement, full-store placement and the physical iPhone
round trip remain open under R-AA21.

### Copy archived attachments from a connected workspace

Open **Settings → Files on this device → Manage saved files** and choose
**Copy archived attachments**. Confirm the displayed server address. The
browser streams a catalog from that workspace and copies eligible files
one at a time. It checks each file's size and archive hash before saving
it in the current browser's attachment library. The source keeps its files.

The receipt counts saved files, existing copies, files over the 16 MiB
per-file limit, and failed downloads. You can cancel during the copy or
retry after an interruption. Completed files stay available and the next
pass only downloads missing bytes. Downloads from the library work after
the app reloads offline, even if the corresponding chat is unavailable.
The catalog is available on data servers with a local archive in the
primary workspace. It uses the client's text or binary Lino preference.

The same browser regression fails on `598295e5` when it looks for the copy
action. With the updated app, the fixture blocks one of three small files
and includes a fourth file above the size limit. Declining confirmation
starts zero file requests. The first run saves two files and reports the
failed and oversized files. A second run downloads only the missing file.
The test then blocks the API and checks the exact downloaded bytes.

Run the new scenario independently with
`ARCHIVE_DEVICE_PLACEMENT_ONLY=1 RUN_BROWSER_E2E=1 E2E_BROWSER=chromium node js/tests/e2e-archive-media-browser.mjs`.
The registered archive-media group passes in Chromium and Ubuntu 26.04
WebKit. Twenty-two Node tests and seventeen Deno cases with six subtests
also exercise both wire encodings, cancellation while the stream is idle,
quota exhaustion and a catalog interrupted before its completion record.
An independent Playwright Chromium session confirmed an exact source
address, canceled via Escape with zero file reads, and saved all three
available files. It read back thirteen bytes after disconnecting and
measured a 390-pixel viewport with no page exceptions.
[Fixture and check output](data/archive-device-placement.tar.gz).

| Before                                                                                                             | Copy action in Settings                                                                                         |
| ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| ![Settings library before the archive copy action](../../screenshots/issue-56-archive-device-placement/before.png) | ![Settings library with the archive copy action](../../screenshots/issue-56-archive-device-placement/after.png) |

![Phone confirmation shows the connected archive source and per-file limit](../../screenshots/issue-56-archive-device-placement/confirm.png)

![Phone receipt reports two saved files, one oversized file and one failed download](../../screenshots/issue-56-archive-device-placement/receipt.png)

Telegram Web A keeps media size limits close to the download settings. T3
Code puts the choice beside the Settings help text. The archive library
uses the app's shared confirmation and file controls. [Telegram Web A data and storage settings](https://github.com/Ajaxy/telegram-tt/blob/f67a40879a7d78c2683ec5a296cf55bc22417d56/src/components/left/settings/SettingsDataStorage.tsx#L67-L176) ·
[T3 Code Settings rows](https://github.com/pingdotgg/t3code/blob/08a463e29976617134de01e9341f898bc881d0eb/apps/web/src/components/settings/AppearanceSettingsPanel.tsx#L150-L180).

### Keep archived attachments automatically

Open **Settings → Files on this device → Manage saved files** and select
**Copy automatically**. Confirm the exact address.
The app remembers this choice for the current browser origin's primary
workspace. The source keeps its files. The app scans when it opens, returns
online, recovers a server read, finishes importing an archive, or returns
to the foreground after five minutes. It copies eligible files one at a time
with the same size and integrity checks as the manual action.

**Remove device copy** now excludes that file from automatic copies. An
explicit save or transfer import can keep it again. **Turn off automatic
copy** stops copying and retains completed saves. A completed receipt
includes the number of skipped files you chose to exclude.

The browser regression on `cce8d419` fails while looking for the automatic
control. The updated test confirms the correct server, removes one of
three copies, creates a new file on the same server and reconnects. Only
the new file is downloaded. Reloading retains the preference and the
exclusion. Turning it off and reloading leaves previously saved files
available with zero archive requests. Run the scenario independently with
`ARCHIVE_DEVICE_AUTOMATIC_ONLY=1 RUN_BROWSER_E2E=1 E2E_BROWSER=chromium node js/tests/e2e-archive-media-browser.mjs`.

The archive-media group passed in Chromium and Ubuntu 26.04 WebKit.
Twenty-five Node tests and twenty Deno cases with six steps passed.
An independent Playwright Chromium session confirmed the source, canceled
with zero archive reads, and saved all three fixture files. After removing
one file and reloading, both retained copies were present and the removed
file was excluded. The 390-pixel viewport fit without horizontal overflow.

| Before                                                                                                               | Automatic copy                                                                                                                          |
| -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| ![Settings library before the automatic copy option](../../screenshots/issue-56-archive-placement-policy/before.png) | ![Settings receipt for a reconnect with a new file and an excluded file](../../screenshots/issue-56-archive-placement-policy/after.png) |

![Confirmation shows the exact source and per-file limit](../../screenshots/issue-56-archive-placement-policy/confirm.png)

[Fixture and check output](data/archive-placement-policy.tar.gz), SHA-256
`b348d5e49aa9708d4d540eb25278ee30202e1b8dcc4c639865d8ea066b8f6ece`.
