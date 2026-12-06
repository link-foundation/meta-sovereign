# Cross-device work plan for issue 56

This checklist tracks the browser, mobile, desktop and server requirements from the [issue work plan](PLAN.md).

### Connect without browser peer replication (R-AA20 and R-AA21)

- [x] Add an origin-local preference that stops browser WebRTC replication while retaining server access.
- [x] Verify session closure, preference persistence, retained records and fresh sessions when re-enabled. [Browser regression and screenshots](browser-peer-sync-preference.md)
- [x] Recover only the selected workspace and account's derived reply cache while offline. [Workspace isolation regression](reply-cache-ownership.md#keep-reply-suggestions-in-their-source-workspace)
- [ ] Verify bidirectional native client and server placement, including partial cache and download transfer to a physical iPhone.

### Save independent recovery dumps to the current device (R-AA17 and R-AA21)

- [x] Download the exact text and binary files from a connected workspace, preserving filename and separating the browser handoff from the native picker outcome. [Regression and screenshots](recovery-dumps.md#save-a-recovery-point-on-the-current-device)
- [x] Recover both downloaded files in fresh stores and test a missing file, unavailable capability, unauthorized origin and locked workspace.
- [x] Restore a selected device file to the confirmed workspace through the app and both Lino API encodings. Verify cancel, older-server capability, changed destination, corrupted input and actual stored data. [Restore regression and screenshots](recovery-dumps.md#restore-a-saved-dump-to-a-connected-workspace)
- [x] Save restorable text and binary dumps from the browser-only store. Verify note data, causal deletions, secret exclusion, protected newer data and zero server backup requests. [Offline export regression and screenshots](recovery-dumps.md#save-browser-records-without-a-server)
- [x] Restore both Lino recovery formats from the device into a browser-only data store. Verify confirmation, corruption, older schemas, parallel changes, causal deletions and secret isolation. [Offline restore regression and screenshots](recovery-dumps.md#restore-a-recovery-dump-into-a-browser-only-installation)
- [x] Copy a listed dump from the confirmed server directly into the app's local store. Verify cancellation, file integrity, workspace changes and offline reload. [Connected copy regression and screenshots](recovery-dumps.md#keep-a-connected-recovery-dump-in-the-browser)
- [ ] Save and reopen a recovery dump through Files on a physical iPhone.

### Select imported attachments for browser storage (R-AA21)

- [x] Verify and store a selected imported attachment, then report that it can be read locally.
- [x] Reload without reading the server file and remove only the device copy. [Chromium and WebKit checks and screenshots](archive-device-copy.md)
- [x] Keep the imported files from selected messages in the shared conversation view. Verify a partial result, retry only the missing file, then reload from the device copies. [Selection verification](archive-device-copy.md#keep-the-files-from-selected-messages)
- [x] Recover a saved file without the source chat or server API by downloading it from Settings. [Offline recovery regression and screenshots](archive-device-copy.md#recover-saved-files-without-chat-history)
- [x] Export and restore a selected attachment into a second offline app installation. [Transfer regression and screenshots](archive-device-copy.md#transfer-a-selected-attachment-to-another-installation)
- [x] Restore several selected transfer files offline with a receipt for successful and rejected files. [Batch regression and screenshots](archive-device-copy.md#restore-several-transfer-files)
- [x] Export selected attachments from one Settings page as a single file and restore them in a separate offline installation. [Export regression and screenshots](archive-device-copy.md#export-selected-files-in-one-transfer)
- [x] Confirm a connected data server and recover exact selected attachment bytes there from Settings or a portable transfer through the CLI. [Restore regression and screenshots](archive-device-copy.md#restore-copies-to-a-data-server)
- [x] Copy eligible archived attachments from one connected workspace to the browser. Confirm the source and retry missing files after an interruption. [Catalog regression and screenshots](archive-device-copy.md#copy-archived-attachments-from-a-connected-workspace)
- [x] Opt in to automatic copies of eligible archived attachments from a confirmed workspace, keep individual removals excluded and turn the policy off. [Browser regression and screenshots](archive-device-copy.md#keep-archived-attachments-automatically)
- [x] Route native attachment downloads and both export types through the system document picker. [Bridge regression and screenshots](archive-device-copy.md#save-an-exported-attachment-from-the-native-shell)
- [x] Save through the real Android picker and read back the exact bytes on the hosted emulator. [Hosted log and screenshot](archive-device-copy.md#save-an-exported-attachment-from-the-native-shell)
- [x] Save through the real iOS picker and read back the exact bytes on the hosted simulator. [Hosted log and picker comparison](archive-device-copy.md#distinguish-saving-from-reopening-on-ios)
- [ ] Reopen the transfer through iOS Files and verify the complete workflow on physical devices.
- [ ] Verify automatic, full and partial device placement, including native iPhone cache and downloads.

### Open the shared app from the GitHub Pages project site (R-AA18)

- [x] Build a direct project-relative `/app/` entry and link it from the download landing page.
- [x] Verify the app route, assets and navigation in the static artifact. [Page tests and screenshots](pages-app-entry.md)
- [ ] Verify the production Pages deployment.

### Enter a known server address in browser-only mode (R-AA20)

- [x] Reproduce the incorrect discovery path and missing address control.
- [x] Validate and save the origin from the shared form and verify that the
      browser probes the canonical endpoint. [Reproduction and screenshots](server-address-recovery.md)
- [x] Keep the data server selected in Settings, hold offline if it is unreachable, and restore automatic discovery on request. [Connection regression and screenshots](server-address-recovery.md#keep-the-selected-data-server)
- [x] Add an explicit iOS Bonjour search and verify the shared picker with a simulated native bridge. [Setup and verification](nearby-server-discovery.md)
- [x] Give offline mobile users server connection guidance and verify the shared form and nearby search. [Focused regression and screenshots](server-address-recovery.md#find-a-server-from-the-offline-mobile-app)
- [x] Generate an Android NSD bridge with the Android 17 permission and verify registration against the locked native template. [Setup and verification](nearby-server-discovery.md#android)
- [x] Add an explicit Electron DNS-SD search and verify owned-window access, loopback DNS-SD, and the shared address picker. [Desktop setup and verification](nearby-server-discovery.md#electron-desktop)
- [x] Reuse the default Electron UI origin so saved data and Settings persist after relaunch. [Restart regression and screenshots](nearby-server-discovery.md#desktop-origin-across-restarts)
- [x] Replicate durable link records over certificate-verified WSS from the CLI. [Loopback TLS regression](native-sync-session.md#cli-replication-over-verified-tls)
- [x] Replicate between two running JavaScript data servers and pause the link while the initiating workspace is locked. [Two-server TLS regression](native-sync-session.md#replicate-between-running-data-servers)
- [x] Reconcile history and relay live links through an intermediate server with multiple trusted certificates. [Three-server TLS regression](native-sync-session.md#replicate-through-an-intermediate-server)
- [x] Display the configured outbound connection's transport state in Settings and verify status recovery in a narrow browser viewport. [Connection status regression](native-sync-session.md#see-the-outbound-connection-in-settings)
- [ ] Verify advertised discovery, TLS data access and bidirectional sync on separate physical mobile and desktop devices.

### Use a desktop browser worker from the mobile client (R-AA22)

- [x] Compare WKWebView, alternate browser engine entitlements, Docker Desktop, and iOS emulation.
- [x] Hide stale provider actions when the worker or connection is unavailable and verify read-only recovery.
- [x] Verify the narrow Pages client and a separate worker origin over text Lino. [Regression and screenshots](mobile-browser-worker.md)
- [x] Verify authenticated browser-only routing with a separately selected data server, including an outage and receipt recovery. [Separate browser worker](separated-browser-worker.md)
- [ ] Verify physical iPhone operation and authenticated LAN pairing from the signed app.
