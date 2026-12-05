# Browser automation from a mobile client

The shared React app can use a desktop browser worker through the existing
server connection. The app reads available providers before it offers
inspection, sending, or watch controls. When the connection goes offline or
the capability read reports that the worker is unavailable, the controls are
withdrawn. Reloading capabilities reads the saved review or receipt by ID.
Sending still requires a separate confirmation.

On `2fb6edd6`, a worker capability request returning HTTP 404 hid the provider
picker but left the previously loaded **Send “Yes” in the provider chat**
button enabled. The focused browser regression reproduces that sequence at a
390-pixel viewport, verifies that no provider action takes place before
confirmation, and simulates a transport outage separately. Restoring the
connection retrieves the receipt for the original send.

| Before                                                                                                                                | Worker unavailable                                                                                                 | Worker available again                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| ![The provider send remained enabled after the capability was withdrawn](../../screenshots/issue-56-mobile-browser-worker/before.png) | ![The unavailable worker message with no send control](../../screenshots/issue-56-mobile-browser-worker/after.png) | ![The recovered review with a send control at a 390-pixel width](../../screenshots/issue-56-mobile-browser-worker/recovered.png) |

## iPhone execution options

- The bundled client uses WKWebView. Apple documents an entitlement process
  for using an alternate browser engine in the European Union and sets
  distribution requirements for apps that download executable code. An
  entitlement needs separate approval and does not provide a desktop browser
  automation environment. [WKWebView](https://developer.apple.com/documentation/webkit/wkwebview) · [Alternative browser engines](https://developer.apple.com/support/alternative-browser-engines/) · [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/#software-requirements)
- Docker documents Docker Desktop for Mac, Windows, and Linux. UTM SE offers
  an iOS emulator that interprets guest instructions without JIT. Local
  emulation remains an option to investigate experimentally, including
  provider compatibility, resource consumption and behavior when the app is
  suspended. [Docker Desktop](https://docs.docker.com/desktop/) · [UTM on iOS](https://docs.getutm.app/installation/ios/)
- A desktop worker can run the provider's headed browser and keep its session
  on the desktop. The client needs a trusted connection and a positive
  capability response. Existing loopback server and explicit origin controls
  still apply. The browser peer sync preference makes browser-to-browser
  replication optional. [Local server setup and security](../../LOCAL-SERVER-SECURITY.md) · [Connect with browser peer sync off](browser-peer-sync-preference.md)

The Chromium and WebKit regressions use an isolated desktop worker with a
synthetic provider. Playwright MCP also served the Pages app on a separate
origin and connected it to the worker using the **Server address** form. The
worker returned the exact CORS origin and a `text/lino` capability response.
The synthetic provider confirmed message `102` after the explicit selection,
and the 390-pixel viewport had no horizontal overflow.

The [separate worker connection](separated-browser-worker.md) adds
authenticated browser routing while keeping a separate data server. Physical
iPhone execution and authenticated LAN pairing in the signed app remain open
under R-AA20 and R-AA22.

[Verification archive](data/mobile-browser-worker.tar.gz) · [SHA-256 manifest](data/mobile-browser-worker.tar.sha256.json)
