# Find a nearby server on iOS, Android or desktop

The generated Capacitor 9 iOS shell browses the local DNS-SD service
`_meta-sovereign._tcp` only when the owner presses **Find nearby servers** in
the server address form. Apple requires a usage description and a Bonjour
service declaration for this native operation. The app uses Network.framework
to browse for up to five seconds and reads only the advertised HTTPS origin.
See [Apple TN3179](https://developer.apple.com/documentation/technotes/tn3179-understanding-local-network-privacy)
and [NWBrowser](https://developer.apple.com/documentation/network/nwbrowser).

## Set up an advertisement

Start with a Meta Sovereign HTTPS endpoint the device already has permission to
reach. The example uses a protected LAN gateway at `https://desk.local:8843`.
Use an HTTPS certificate that covers the local name and is trusted by the
device. Allow the app origin in the data server's `--allow-origin` list. Use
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

Open **Settings → Server**, press **Find nearby servers** and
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

## Electron desktop

The desktop app searches for the same service over IPv4 multicast DNS for up
to five seconds. The picker sends a single request to the Electron main process
from the app's own window. That request closes with the window. macOS can prompt
for local network access. The picker filters results to HTTPS `.local` origins
and lets the owner apply the address.

The desktop app remembers its default local UI port after the first launch.
Allow that exact origin on the data server, or start the desktop app with a
specific local UI port such as `--port=8787`. For example, allow
`https://127.0.0.1:8787` when the desktop UI uses TLS on port 8787. Use the
scheme of the desktop window and trust the advertised server's certificate
on the desktop.

## Verification

Eighteen focused Node tests passed with the locked runtime dependencies. They
cover the absence of the native bridge, explicit browsing, result validation,
and idempotent native template registration that preserves other services.
The patched locked Capacitor template passed plist validation and Swift parsing
on Linux. The hosted iOS build at `f509a967` confirmed the final simulator
app's Bonjour declaration and launched the app.
[iOS build and launch log](https://github.com/link-foundation/meta-sovereign/actions/runs/47500898102/job/145614448213)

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
in the packaged APK. The hosted Android build at `f509a967` confirmed the
permission and launched the app in the emulator.
[Android build and launch log](https://github.com/link-foundation/meta-sovereign/actions/runs/47500898102/job/145614448246)

The [Android evidence archive](data/android-nearby-server-discovery.tar.gz)
includes the template checks and [SHA-256 manifest](data/android-nearby-server-discovery.tar.sha256.json). The browser test uses a stub for native discovery and
intercepts the example hostname. The Linux Swift parser checks syntax.

Fifteen focused Node tests passed for the desktop shell, IPC and picker.
The pinned mDNS library exchanged a DNS-SD request and response over loopback
and closed its socket. Two isolated 1280 × 844 Chromium contexts confirmed
that the desktop picker waits for Apply before probing the fixture server,
filters public addresses and handles permission errors and empty results.
See [before](../../screenshots/issue-56-desktop-nearby/before.png),
[results](../../screenshots/issue-56-desktop-nearby/results.png),
[permission error](../../screenshots/issue-56-desktop-nearby/permission-error.png)
and [applied](../../screenshots/issue-56-desktop-nearby/applied.png).
The [desktop evidence archive](data/desktop-nearby-server-discovery.tar.gz)
includes the [SHA-256 manifest](data/desktop-nearby-server-discovery.tar.sha256.json).

R-AA20 still requires verification on separate physical devices with an
owner-controlled LAN advertisement and trusted HTTPS endpoint, as well as
bidirectional synchronization across device and server placements.

### Desktop origin across restarts

The desktop shell originally requested a new free port on every default launch.
Chromium treats each port as a different origin, so the new window could lose
access to its saved server selection and IndexedDB attachment copies.

The focused startup test reproduced the second request for port zero before the
fix. It passed after the fix along with twenty other desktop tests. Coverage
includes a busy saved port, explicit port overrides, and concurrent first
launches competing to save the assigned port.

Playwright used the actual desktop startup routine and HTTP server with a
window stub. With a changing test port, Settings lost the saved address. With
the remembered port, Settings retained the address and reconnected to the
selected data server after a server restart. See the [changing origin](../../screenshots/issue-56-desktop-origin/new-origin.png)
and [remembered origin](../../screenshots/issue-56-desktop-origin/remembered-origin.png)
screenshots and the [verification archive](data/desktop-ui-origin.tar.gz)
with its [SHA-256 manifest](data/desktop-ui-origin.tar.sha256.json).

### Packaged Electron startup

The Windows x64 and arm64 installer smoke tests on `434a8f55` timed out
after Electron's debugger attached and before the browser window opened.
The new desktop discovery module loaded the web connection preferences,
which import React. React is a development dependency used to build the
browser bundle and is absent from the staged production application.

The [production import experiment](../../../experiments/issue-56/desktop-nearby-production-import.mjs)
reproduces the startup dependency error by rejecting React imports. It passes
with the shared URL validation in a dependency-free module. Packaging now
imports the actual Electron entry point using the staged production
dependencies before it builds any installer.

[Windows x64 failure](https://github.com/link-foundation/meta-sovereign/actions/runs/47502761626/job/145620851103)
and [Windows arm64 failure](https://github.com/link-foundation/meta-sovereign/actions/runs/47502761626/job/145620851259).

Both installers passed on `6045460d`. Each hosted job installed the app
silently, confirmed the installer did not start the app, launched the installed
executable, and captured the running interface.
[Windows x64 run](https://github.com/link-foundation/meta-sovereign/actions/runs/47503902289/job/145624058884)
· [Windows arm64 run](https://github.com/link-foundation/meta-sovereign/actions/runs/47503902289/job/145624058885).

The [x64 capture](../../screenshots/issue-56-windows-startup/desktop-launch-windows-x64.png)
and [arm64 capture](../../screenshots/issue-56-windows-startup/desktop-launch-windows-arm64.png)
show the inbox on first launch. The [archive](data/windows-packaged-startup.tar.gz)
and [manifest](data/windows-packaged-startup.tar.sha256.json) retain the
four installer logs and both captures. On the failing commit Electron stopped
before there was an application window to capture.
