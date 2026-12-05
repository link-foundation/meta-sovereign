# Find a nearby server on iOS or Android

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
phone. Allow the app origin in the data server's `--allow-origin` list. Use
`capacitor://localhost` for iOS or `https://localhost` for Android. The local server's default listener binds to loopback.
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

In the mobile app, open **Settings → Server**, press **Find nearby servers** and
grant local network access if prompted. Tap an address to fill the form, then press
**Use this server** to save it and connect. The form only lists valid HTTPS
`.local` origins and treats advertisements as suggestions. The ordinary
discovery request checks the selected server over HTTPS. The manual server
address is available when the search is empty or access is denied.

## Android

The generated Capacitor Android shell uses Network Service Discovery to browse
the same service. The search runs for up to five seconds and resolves at most
32 services to read the advertised HTTPS origin. It uses the same address form
and sends the ordinary HTTPS status request only after the owner applies an
address.

With the pinned target SDK 37, Android 17 and later ask for Nearby Devices
permission on the first search. The permission allows the WebView to use the
advertised local hostname for HTTPS certificate validation and subsequent
connections. Denying or revoking permission keeps local connections blocked by
Android. Start a search to grant access before connecting to a manually entered
local address. Other server addresses can still be entered manually. See
[Android local network permissions](https://developer.android.com/privacy-and-security/local-network-permission)
and [Network Service Discovery](https://developer.android.com/develop/connectivity/wifi/use-nsd).

## Verification

Eighteen focused Node tests passed with the locked runtime dependencies. They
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

The pinned Capacitor Android template passed manifest validation and registered
the plugin before loading the bridge. The Android workflow checks the permission
in the packaged APK. The [Android evidence archive](data/android-nearby-server-discovery.tar.gz)
includes the template checks and [SHA-256 manifest](data/android-nearby-server-discovery.tar.sha256.json). The browser test uses a stub for native discovery and
intercepts the example hostname. The Linux Swift parser checks syntax.

The remaining R-AA20 evidence includes a real advertisement, discovery and data
connection from physical iOS and Android devices, along with native discovery
on desktop.
