# Find a nearby server on iOS

The generated Capacitor 9 iOS shell browses the local DNS-SD service
`_meta-sovereign._tcp` only when the owner presses **Find nearby servers** in
the server address form. Apple requires a usage description and a Bonjour
service declaration for this native operation. The app uses Network.framework
to browse for up to five seconds and reads only the advertised HTTPS origin.
See [Apple TN3179](https://developer.apple.com/documentation/technotes/tn3179-understanding-local-network-privacy)
and [NWBrowser](https://developer.apple.com/documentation/network/nwbrowser).

## Set up an advertisement

Start with a Meta Sovereign HTTPS endpoint the phone already has permission to
reach. The example uses a protected LAN gateway at `https://desk.local:8843`.
Use an HTTPS certificate that covers the local name and is trusted by the
phone. Allow the iOS app origin `capacitor://localhost` in the data server's
`--allow-origin` list. The local server's default listener binds to loopback.
Keep that listener behind the TLS gateway and enforce access at the gateway or
network boundary. An origin allowlist controls browser access, and DNS-SD
advertises an address. Access for native clients is a separate control.
See [local server security](../../LOCAL-SERVER-SECURITY.md#browser-and-transport-access).

Run one of these commands on the owner-controlled LAN that serves the endpoint.
The name and address below are examples. Stopping the registration process
withdraws the service.

```sh
# macOS
dns-sd -R 'Meta Sovereign' _meta-sovereign._tcp local. 8843 origin=https://desk.local:8843

# Linux with Avahi
avahi-publish-service 'Meta Sovereign' _meta-sovereign._tcp 8843 origin=https://desk.local:8843
```

See the [Apple DNS-SD command source](https://github.com/apple-oss-distributions/mDNSResponder/blob/main/Clients/dns-sd.c)
and the [Avahi registration manual](https://github.com/avahi/avahi/blob/master/man/avahi-publish.1.xml.in).

In the iOS app, open **Settings → Server**, press **Find nearby servers** and
grant Local Network access. Tap an address to fill the form, then press
**Use this server** to save it and connect. The form only lists valid HTTPS
`.local` origins and treats advertisements as suggestions. The ordinary
discovery request checks the selected server over HTTPS. The manual server
address is available when the search is empty or access is denied.

## Verification

Seventeen focused Node tests passed with the locked runtime dependencies. They
cover the absence of the native bridge, explicit browsing, result validation,
and idempotent native template registration that preserves other services.
The patched locked Capacitor template passed plist validation and Swift parsing
on Linux. The hosted iOS job checks the final simulator app's declarations.

The Chromium test used two isolated 390 × 844 contexts and a simulated native
bridge. The baseline had only the manual address form. The updated form
excluded a public address, showed permission and empty results, held the
existing connection while selecting an address, and probed the selected test
server after Apply. The page width and scroll width were both 390 pixels.
See [before](../../screenshots/issue-56-nearby-servers/before.png),
[results](../../screenshots/issue-56-nearby-servers/results.png),
[permission error](../../screenshots/issue-56-nearby-servers/permission-error.png)
and [applied](../../screenshots/issue-56-nearby-servers/applied.png).
The [evidence archive](data/nearby-server-discovery.tar.gz) includes the
focused checks, screenshots and [SHA-256 manifest](data/nearby-server-discovery.tar.sha256.json).

The remaining R-AA20 evidence is a real advertisement, discovery and data
connection from a physical iPhone, along with equivalent native discovery on
Android and desktop. The browser test uses a stub for native discovery and
intercepts the example hostname. The Linux Swift parser does not resolve Apple
SDK types.
