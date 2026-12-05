# Use a separate browser worker

A browser worker runs provider browser sessions on a desktop. The mobile or
web client keeps its current data connection and sends browser review
operations to the worker you select. A tab can use the worker with browser
peer sync disabled. The worker receives review inputs when you use browser
automation, including any planning data you provide for that review.

## Start the worker

1. Start the regular Meta-Sovereign JS server on the desktop with the browser
   providers and slots you want to use. Check those providers on the desktop
   first.
2. Use a PEM certificate and key for the endpoint address you will enter in
   the client. The certificate must match the address and be trusted on
   the client device.
3. Create a private worker key file and start the HTTPS endpoint. Replace the
   listen address, certificate paths and allowed client origin for your setup.

```sh
umask 077
openssl rand -hex 32 > browser-worker.key
meta-sovereign serve-browser-worker \
  --listen=192.168.1.25 \
  --allow-origin=capacitor://localhost \
  --cert=/path/to/worker-certificate.pem \
  --tls-key=/path/to/worker-private-key.pem \
  --key-file=browser-worker.key
```

The example accepts requests from the bundled iOS app. Use
`https://localhost` for the bundled Android app, or the exact website origin
such as `https://link-foundation.github.io` for the Pages client. The default
listener is `127.0.0.1:8790`. Set `--listen` to an address reachable from the
client if the listener and app are on different devices. Keep the listener
on a network you trust and share the key through a private channel.

The default upstream is `https://127.0.0.1:8787`. For a private local
certificate authority, start the worker process with
`NODE_EXTRA_CA_CERTS=/path/to/local-ca.pem` as appropriate for your Node
installation. If you have explicitly disabled TLS on the loopback server,
use `--target=http://127.0.0.1:8787`. Keep the main server on loopback when
you only want to expose the browser worker. The worker endpoint forwards
only the browser answer capabilities, review, watch and unread actions.
It uses the same server-side provider configuration and passcode state.

## Connect a client

1. Open **Settings**, then find **Browser worker** under **Connection
   recovery**.
2. Enter the worker HTTPS origin and the key. Choose **Connect worker**.
   The tab verifies the worker's capability endpoint before saving the
   connection for the tab session.
3. Open **Provider browser answers** in Automation, Chat or Operator.
   The controls appear for providers the worker reports as available.
   If a worker becomes unavailable, reload the browser capabilities to
   recover a saved review or check its delivery receipt.

Choose **Disconnect worker** to remove the address and key from this tab
and use browser capabilities from the main server again. Browser review
identifiers are kept separately by worker origin.
