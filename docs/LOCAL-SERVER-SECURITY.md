# Local server setup and security

The default app is <https://link-foundation.github.io/meta-sovereign/>. The server is its local backend. It binds to `127.0.0.1`, does not expose a LAN listener, and redirects `/` to GitHub Pages. Its web UI is disabled unless `--local-ui=true` or `MS_LOCAL_UI=on` is explicitly set. Desktop shells enable their bundled UI themselves.

From a source checkout, one command sets up and starts the server:

```bash
node js/bin/meta-sovereign.js serve
```

In an interactive terminal on macOS, `serve` creates or reuses the installation's certificate, protects its private key with Secure Enclave, checks whether macOS already trusts that exact certificate for `localhost` and `127.0.0.1`, and requests trust only if necessary. macOS may ask for your password. It then opens the GitHub Pages app. Headless runs can explicitly request the same setup and browser launch:

```bash
node js/bin/meta-sovereign.js serve --trust=true --open=true
```

Use `--trust=false` to leave system trust unchanged and `--open=false` to keep the browser closed. The standalone `trust` command remains available. Certificate trust is an OS decision; a website cannot grant it silently. When trust is declined, the server prints how to complete setup later.

Server startup also supports [layered readable Lino configuration](SERVER-CONFIGURATION.md), with local app-folder values overriding user values and explicit options taking precedence.

## Certificate identity and hardware protection

Each installation generates a random P-256 key and a unique self-signed leaf certificate. The certificate covers only `localhost`, `127.0.0.1` and `::1`; it is not a certificate authority. Startup prints its SHA-256 fingerprint. Before reusing an existing identity, the server checks its validity, loopback names, self-signature and matching private key. Expiring certificates are renewed and need trust again.

On supported Macs, a small bundled Swift source helper uses CryptoKit to create a device-only, non-exportable Secure Enclave wrapping key. It encrypts the TLS private key with authenticated encryption bound to the certificate fingerprint. Only the encrypted envelope is stored in `<store>/tls/localhost.key`, with owner-only permissions. Copying the store to another computer does not make that certificate usable there. When macOS reports that the protected key is temporarily inaccessible (OSStatus −25308), `serve` explains that the Mac must be unlocked and retries every five seconds. This preserves the existing trusted identity. Other failures to unlock a protected key stop TLS startup; the key is never silently replaced or downgraded to HTTP. The device-only key is available only while the Mac is unlocked, as described in [Apple’s accessibility documentation](https://developer.apple.com/documentation/security/ksecattraccessiblewhenunlockedthisdeviceonly). See [Apple's Secure Enclave key documentation](https://developer.apple.com/documentation/security/protecting-keys-with-the-secure-enclave).

This protects the key **at rest**. Node decrypts its TLS key into process memory for the TLS handshake; TLS signing itself does not run inside Secure Enclave. An attacker already running code as your user on the original unlocked Mac can potentially use the key. This is not hardware attestation, client authentication, or protection from a compromised local account.

The Swift helper is compiled locally using the macOS Command Line Tools. On a Mac without that toolchain or Secure Enclave support, setup reports the problem rather than claiming hardware protection. `--hardware-key=false` explicitly opts into an owner-only file key for a new, unprotected installation. It does not remove protection from an existing sealed key. Windows and Linux currently use unique owner-only file keys; TPM/CNG protection is not implemented.

## Browser and transport access

On Node, trusted local HTTPS negotiates HTTP/2 so API calls remain independent of media downloads and open event streams. HTTP/1 clients and WebSocket upgrades remain supported on the same port. Authority/Host validation and Origin restrictions apply to both versions. See the [Node HTTP/2 compatibility API](https://nodejs.org/api/http2.html#compatibility-api).

The JavaScript and Rust HTTP servers allow browser requests only from their own exact loopback origin or `https://link-foundation.github.io` by default. The scheme, host and port must match for same-origin requests. Other origins, including `null`, unrelated GitHub Pages sites, other localhost ports and Capacitor WebViews, are refused unless explicitly configured. Origin checks also apply before `/ws` sync and `/rtc` signaling upgrades. The Rust server does not implement TLS or hardware key protection; use the JavaScript server for Safari's trusted HTTPS connection.

Preflight responses echo the exact allowed origin, list supported methods and headers, and grant private-network access only for an allowed preflight. There are no wildcard CORS responses. Requests from denied origins are refused on reads as well as writes. Browser cross-site requests without an Origin header are refused except for the JavaScript server's public discovery beacon. The beacon contains only discovery capability information.

The hosted app probes HTTPS before HTTP and requires the `meta-sovereign` service identifier in the lightweight `/api/status?probe=1` response (or a legacy full status response). The probe inherits the same origin and passcode checks but does not scan or verify the archive. Each probe has a timeout, so an unrelated or stalled service cannot trap discovery. Safari connects over local HTTPS after trust; When TLS is enabled, direct localhost UI and API requests over HTTP redirect to HTTPS; direct plaintext socket upgrades are refused. HTTP remains available to the explicitly allowed GitHub Pages origin for browser compatibility, and `--tls=false` is an explicit opt-out. The browser may separately ask for local-network permission. No LAN scanning or remote listener is enabled by default.

`--allow-origin`, `MS_ALLOW_ORIGINS`, `--ui-url`, `MS_UI_URL` and `MS_ALLOW_HOSTS` are explicit overrides; only set them for sources you intend to trust. Mobile WebViews must explicitly configure their origin. CORS is a browser boundary, not authentication for local programs: local CLI requests without Origin remain supported. GitHub Pages origins do not include repository paths, so the browser cannot distinguish separate repositories hosted under the same `link-foundation.github.io` origin.

To revoke this installation's certificate trust:

```bash
node js/bin/meta-sovereign.js trust --remove=true
```

Revoking trust leaves the local data and protected key in place. Keep `<store>/tls/` private and out of version control. Restore a backup onto another computer as data, then create and trust that computer's own TLS identity rather than copying a sealed device key.

The default store is the OS user’s application folder. Startup migrates an older checkout store without changing its certificate or protected key. See [persistent data and migration](CHAT-READINESS.md#durable-application-folder).

## Replicate link records over WSS

The CLI can connect to an exact `/ws` endpoint over TLS. Use the same Lino
encoding on both peers. This example uses the installation certificate from the
local server and a separate replica store.

```bash
NODE_EXTRA_CA_CERTS=/path/to/store/tls/localhost.crt node js/bin/meta-sovereign.js sync-connect \
  --store=/path/to/replica --url=wss://localhost:8787/ws --sync-format=binary
```

In Node, set `NODE_EXTRA_CA_CERTS` before launch if you use a private trust
root. Verify its fingerprint with the server owner before trusting it. For
access from another device, use a privately reachable TLS gateway with a
certificate valid for the gateway hostname. Configure the gateway to permit
access only from authorized devices and forward WebSocket upgrades for
`/ws` to the loopback server. The local certificate covers loopback addresses,
and the server applies its passcode lock to new upgrades. Locking the server
also disconnects its open `/ws` sync and `/rtc` signaling sockets. The client
requires certificate verification and exits when the server closes the
connection.

To keep both JavaScript data servers running during replication, configure
the peer when starting one of them.

```bash
NODE_EXTRA_CA_CERTS=/path/to/private-ca.pem node js/bin/meta-sovereign.js serve \
  --store=/path/to/replica --sync-peer=wss://data.example.com/ws --open=false
```

Each server keeps its own durable store. The link exchanges existing and new
records in both directions using binary Lino. Secret records, attachment files,
and provider browser sessions stay on their original server. Configure one
outbound peer per server and use a single connection for each pair. Restrict
the remote gateway to authorized devices before enabling replication. The
outbound link pauses when the local workspace locks and reconnects when it
unlocks. It also reconnects after a network interruption. Run `serve` again
with `--sync-peer=none` to remove the peer from a running server.

Servers can relay records through an intermediate server. For example, start A,
point B at A, and point C at B. A and C exchange records through B. When using
several loopback installations on one host, trust each destination certificate.
New local certificates have distinct subjects so a trust bundle can include
several of them. Older certificates with a shared subject may collide in a
single trust bundle. Existing stores keep their certificate until normal renewal;
use a private gateway with distinct certificates if those stores need concurrent
trust before renewal.

Settings shows whether the configured connection is open, connecting, or
waiting for a retry. The status reports the transport state. Check the target
archive to confirm it has received the records you expect.

## WhatsApp Business Cloud callback

The JavaScript server can receive signed inbound WhatsApp Business Cloud
messages for one configured business account and phone number. Start the
local server with four environment variables supplied by its service
manager or secret manager.

| Environment variable               | Value                                                       |
| ---------------------------------- | ----------------------------------------------------------- |
| `MS_WHATSAPP_WEBHOOK_APP_SECRET`   | Meta app secret, 32 hexadecimal characters                  |
| `MS_WHATSAPP_WEBHOOK_VERIFY_TOKEN` | A randomly generated URL-safe token of 32 to 128 characters |
| `MS_WHATSAPP_WEBHOOK_ACCOUNT_ID`   | WhatsApp Business Account ID                                |
| `MS_WHATSAPP_WEBHOOK_PHONE_ID`     | Meta phone number ID                                        |

The callback is disabled until all four values are valid. Keep the listener
bound to loopback. Configure your public HTTPS gateway to expose only exact
`GET /hooks/whatsapp` and `POST /hooks/whatsapp` to this listener. Set the
upstream Host to its configured loopback address, forward the original query,
and preserve the POST bytes and `X-Hub-Signature-256` header. Avoid logging
callback bodies, authorization material and the handshake query. Keep every
other server route private. If the gateway terminates TLS and uses plaintext
for its loopback upstream, start the local server with `--tls=false`. The app's
trusted local HTTPS configuration works with an HTTPS upstream that trusts the
installation certificate.

In Meta's app dashboard, register that HTTPS URL and the matching verification
token, then subscribe to the `messages` field for the configured business
account. A valid verification response echoes the challenge. A POST succeeds
once its inbound messages and matching delivery updates are in storage. The callback rejects
events when the store is locked. Use Connections → WhatsApp or the local
Lino status to check the latest signed event observed by the current worker.

```sh
npx meta-sovereign whatsapp-cloud-status --url=http://127.0.0.1:8787
```

Use the server's actual local port and HTTPS when enabled. The status shows
how many new messages and delivery updates the latest processed event saved.
Cloud API sends begin in the accepted state and retain Meta's message ID.
The signed status event must match the configured phone and the saved
recipient. Use `meta-sovereign chat delivery --id=msg:whatsapp:<message-id>`
against the same private server to look up that message. Reactions and
provider history have separate contracts. See [Meta's webhook overview](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/overview/) and [message status reference](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages/status/).
