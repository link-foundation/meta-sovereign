# Separate browser worker connection

The Pages client previously routed browser review operations to its data
server. A handset that kept its data connection to a different device
could only use that device's browser capabilities. The browser worker
now offers an optional HTTPS connection scoped to browser operations.

The worker listener accepts an exact client origin and a private key. It
forwards only recognized capabilities, review, watch and unread routes to
its loopback server. Both Lino encodings pass through the same bounded
decoder as the existing browser API. Worker responses that lose the
original receipt stay unconfirmed. The client preserves its data
connection, reports loss of worker capabilities, and reloads reviews
from that worker under a separate recovery namespace.

| Before enabling a separate endpoint                                                                              | Connected HTTPS worker                                                                                                              |
| ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| ![Connection recovery before the worker setting](../../screenshots/issue-56-separated-browser-worker/before.png) | ![Connection recovery with a worker address saved for this tab](../../screenshots/issue-56-separated-browser-worker/configured.png) |

The focused Node tests start an HTTPS listener and verify CORS, authentication,
route scope, both wire types, and receipt loss. The Playwright MCP experiment
serves the real Pages bundle and uses distinct origins for the data server
and HTTPS worker. The viewport is 390 × 844. It rejects a wrong key, keeps the
data server connected after worker setup, inspects exactly once, sends exactly
once after confirmation, recovers the synthetic receipt `102` after a
forced worker outage, and removes only the tab's worker connection when
disconnected. The Chromium fixture trusts its disposable HTTPS certificate
through the isolated Playwright context.

[Worker setup at 390 pixels](../../screenshots/issue-56-separated-browser-worker/setup.png) · [Confirmed synthetic receipt](../../screenshots/issue-56-separated-browser-worker/receipt.png)

```sh
node --test --test-concurrency=1 js/tests/browser-worker-connection.test.js
node experiments/issue-56/separated-browser-worker-fixture.mjs
```

Pass the fixture's printed values to the exported function in
`experiments/issue-56/separated-browser-worker-mcp.mjs` together with a
screenshot directory and a Chromium page permitting the temporary certificate.
The fixture uses isolated in-memory stores and a synthetic HeadHunter
provider. The physical iPhone, installed certificate, signed app and
authenticated production provider still need end-to-end verification.

[Worker setup](../../BROWSER-WORKER.md) · [Mobile execution options](mobile-browser-worker.md)

[Verification archive](data/separated-browser-worker.tar.gz) · [SHA-256 manifest](data/separated-browser-worker.tar.sha256.json)
