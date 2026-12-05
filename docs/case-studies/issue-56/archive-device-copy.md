# Keep a copy of an imported attachment on this device

The owner can keep an individual imported attachment from Chat. The browser streams the file within its recorded size, rejects files over 16 MiB, and verifies the SHA-256 from the archive path. Chat reports **Available offline on this device** after the IndexedDB transaction completes and the saved record can be read. Browser storage is scoped to the current origin and account slot. Browser storage eviction may remove the copy. The control is available when the browser provides IndexedDB and Web Crypto and the app is running outside a server-only workspace.

The kept item uses its local bytes whenever the chat record is available. The production media route still provides the original file. **Remove device copy** deletes only the selected browser record. Unselected items continue to use their existing sources. This verifies selective attachment placement for R-AA21. Transfer between devices and placement in native iPhone caches or downloads remain open.

## Reproduce the change

1. Open a chat with an imported image. The parent revision `0dfd2b0b` offers the server image and has no option to keep a copy.
2. Select **Keep on this device** and wait for the offline receipt. Block the archive media route and reload while serving the app shell and chat records. The selected image loads from a blob URL without requesting its server file. The unselected PDF still offers **Keep on this device**.
3. Restore the route and select **Remove device copy**. The image loads again from the intact server file.

The focused browser scenario in `js/tests/e2e-archive-media-browser.mjs` verifies these steps in Chromium and WebKit. It runs with `ARCHIVE_DEVICE_COPY_ONLY=1 RUN_BROWSER_E2E=1 E2E_BROWSER=chromium node js/tests/e2e-archive-media-browser.mjs`. Set `E2E_BROWSER=webkit` for WebKit. The Node tests in `js/tests/archive-device-copy.test.js` verify exact bytes, integrity rejection, size bounds, cancellation, opaque document copies and local removal.

An isolated Playwright MCP session served the exact parent bundle and the rebuilt app on the same fixture. The parent had no copy control. The new app reloaded with zero archive-media requests and restored the original source after removing the local copy. The WebKit probe also surfaced an IndexedDB Blob write `UnknownError`. The verified version stores typed bytes and creates the Blob on read for playback.

| Before | After |
| --- | --- |
| ![Imported chat in the parent revision](../../screenshots/issue-56-archive-device-copy/before.png) | ![Imported chat after reload with its device copy and the server media route blocked](../../screenshots/issue-56-archive-device-copy/after.png) |

[Verification archive](data/archive-device-copy.tar.gz) and [SHA-256 manifest](data/archive-device-copy.tar.sha256.json) include the focused test output, screenshots, source snapshots and the WebKit failure trace.

## Keep small previews compact

Open the imported `cat.png` image and keep a device copy. On `961f721d`, the device copy group stretched the one-pixel fixture preview to 320 CSS pixels. The image now sizes independently of the controls and retains its 10rem minimum preview width wherever the bubble has enough space.

The focused archive device copy scenario reproduced the failure at 20rem in Chromium. With the CSS fix the same regression assertion passed in Chromium and WebKit, along with saving, disconnected media reload and local-only removal. Playwright MCP measured a 160-pixel preview in both the desktop view and a 390-pixel viewport.

| Before | After | Narrow viewport |
| --- | --- | --- |
| ![Small preview stretched to the group width](../../screenshots/issue-56-archive-device-copy-sizing/before.png) | ![Compact preview with local-copy controls](../../screenshots/issue-56-archive-device-copy-sizing/after.png) | ![Compact preview in a 390-pixel viewport](../../screenshots/issue-56-archive-device-copy-sizing/mobile.png) |
