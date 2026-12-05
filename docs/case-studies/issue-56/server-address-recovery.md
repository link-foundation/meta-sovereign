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
