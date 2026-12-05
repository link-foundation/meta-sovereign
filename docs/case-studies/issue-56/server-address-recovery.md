# Recover a connection by entering the server address

The browser-only banner offered a retry for automatic discovery. A user who
already knew the server address had to find a separate guide. If a browser
had already saved an address ending in a slash, discovery requested
`//api/status?probe=1` and stayed offline.

The browser-only banner and local-server guide now share a labeled
**Server address** form. Enter an HTTP or HTTPS origin, such as
`https://desktop.example:8787/`. Discovery removes the trailing slash and
checks the normalized origin once. The form shows an error when the address
includes a path, credentials, query, or fragment. It also reports storage
failure and reloads only when the saved origin can be read back.

## Verification

- The new discovery tests failed on the parent revision `7f59d690`. They
  cover the double-slash request, invalid addresses, refused persistence,
  IPv6 and canonical origins. The connection-guide tests also assert that a
  failed save never reloads the app.
- Playwright MCP served the parent and updated Pages bundles from isolated
  loopback fixtures. The parent probed `//api/status` and showed no address
  control. At a 390px viewport, the new form showed its validation feedback.
  Submitting the root address saved `https://desktop.example:8787`, probed
  `/api/status?probe=1`, and recognized a synthetic Lino discovery response.
  The page had no horizontal overflow.
- R-AA20 remains open. This exercise used a synthetic server response.
  Automatic LAN discovery and bidirectional connections with physical
  devices still need verification.

![Browser-only banner before the address form](../../screenshots/issue-56-server-address/before.png)

![Browser-only banner with the address form on a narrow screen](../../screenshots/issue-56-server-address/after.png)

![Validation feedback for a URL with an API path](../../screenshots/issue-56-server-address/invalid.png)

The [evidence archive](data/server-address-recovery.tar.gz) and its
[SHA-256 manifest](data/server-address-recovery.tar.sha256.json) retain the
focused output, screenshots, source and both bundle hashes.

## Keep the selected data server

A healthy server at the app's origin used to win over an address the user had
saved. Settings now shows the shared **Server address** form when the app is
connected or offline. Saving an address reloads the app and restricts data
server discovery to that origin. If it is unavailable, the app stays offline
and retries the selected server. **Restore automatic discovery** clears the
address and reloads. The separate browser worker can still operate through its
own connection.

The two new discovery regressions failed before the change. The focused run
passed 33 tests across discovery, connection guides and browser worker
routing. Playwright MCP used two isolated loopback servers at 390 × 844. It
verified the selected origin, offline state with no probe to the app's origin,
and restoration of the original connection. A separate browser check verified
that the configured HTTPS worker still recovered the original synthetic
receipt while the primary data server remained connected.

| Before                                                                                                              | Selected data server                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| ![Connection settings before they offered server selection](../../screenshots/issue-56-server-selection/before.png) | ![Connection settings with the selected server and restore action](../../screenshots/issue-56-server-selection/selected.png) |

![Offline state with the selected server still visible](../../screenshots/issue-56-server-selection/unavailable.png)

The address and browser tests do not establish native LAN service discovery.
Apple exempts WKWebView traffic from its local-network privacy prompt.
Native Bonjour browsing has its own local-network permissions and service
declarations. The current mobile shell uses WebView discovery probes and
manually entered addresses. Automatic LAN discovery and physical-device
connections remain open. [Apple TN3179](https://developer.apple.com/documentation/technotes/tn3179-understanding-local-network-privacy)

The [selection evidence archive](data/server-selection.tar.gz) and
[SHA-256 manifest](data/server-selection.tar.sha256.json) preserve the
focused output, screenshots, source and bundle hashes.

## Find a server from the offline mobile app

The iPhone launch showed two terminal commands and a loopback address in
the offline banner. The iOS and Android shells now explain what remains
available on the device and how to connect to Meta Sovereign on another
computer. The shared server form shows the existing nearby search when
a native bridge is available.

The renderer regression failed before the change and passed in all four
locales afterward. Playwright MCP used the real app bundle at 402 × 874
with a simulated iOS bridge. It found two commands before the change and
zero afterward, then selected a synthetic nearby server and confirmed
that its HTTPS origin filled the address field. Native network access
and pairing still require physical-device checks.
[Reproducible browser probe](../../../experiments/issue-56/mobile-offline-banner-mcp.mjs).

![Mobile offline banner before the change](../../screenshots/issue-56-native-device-export/mobile-offline-banner-before.png)

![Mobile offline banner with server connection guidance](../../screenshots/issue-56-native-device-export/mobile-offline-banner-after.png)
