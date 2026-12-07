# Connect to the server with browser peer sync off

Connecting to the server also enabled replication whenever signaling was available. Settings exposed connection recovery preferences only.

Open **Settings → Connection recovery** and clear **Sync records with other browsers**. The app closes its signaling socket and data channels, releases the peer's store subscription, and keeps using its server API. The setting is saved in browser storage for this app origin. Other open tabs of the same origin respond to the storage change. A refused save reports an error and leaves the prior setting active. Existing installs start with their current enabled behavior. Re-enabling creates a fresh session only when the current server and browser support it.

The control governs browser WebRTC replication. Already stored records remain available. Full or partial relocation of provider caches and downloads and physical iPhone validation remain open under R-AA20 and R-AA21.

## Reproduce and verify

Start the isolated Settings fixture with `ISSUE_56_SYNC=1 xvfb-run -a node experiments/issue-56/browser-preferences-ui.mjs` and open its printed origin. With the bundle from `73d13c7e`, one signaling socket opens and Settings offers no peer sync control. With the updated bundle, switching peer sync off closes both tabs' sessions. Reload preserves the selection and a stored record, the server policy read succeeds, and there are zero disabled-phase signaling connections. Switching peer sync back on opens two fresh sessions.

`node --test --test-concurrency=1 js/tests/browser-peer-sync.test.js js/tests/webrtc-signaling.test.js js/tests/i18n.test.js` covers the preference lifecycle, refused persistence, store subscription cleanup, existing broker behavior and locale parity. `BROWSER_PEER_SYNC_ONLY=1 RUN_BROWSER_E2E=1 E2E_BROWSER=chromium node js/tests/e2e-browser-preferences.mjs` runs the focused real-browser regression in the existing browser check. The independent [Playwright MCP scenario](../../../experiments/issue-56/browser-peer-sync-mcp.mjs) verifies two tabs, server reads, reload and local data retention. It uses isolated data and no provider accounts. The focused Chromium and WebKit regressions and the existing WebKit Settings scenario passed. See the [archived browser and runtime receipts](data/browser-peer-sync.tar.gz) and [checksums](data/browser-peer-sync.tar.sha256.json).

| Before                                                                                                                                                                                    | After                                                                                                                                                                                               |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Connection recovery on the parent commit](https://github.com/link-foundation/meta-sovereign/blob/issue-56-2677debd3a31/docs/screenshots/issue-56-browser-peer-sync/before.png?raw=true) | ![Connection recovery with browser peer sync disabled](https://github.com/link-foundation/meta-sovereign/blob/issue-56-2677debd3a31/docs/screenshots/issue-56-browser-peer-sync/after.png?raw=true) |

![Connection recovery at a 390-pixel viewport](https://github.com/link-foundation/meta-sovereign/blob/issue-56-2677debd3a31/docs/screenshots/issue-56-browser-peer-sync/mobile.png?raw=true)
