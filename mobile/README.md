# Mobile Shell (languages: en • [zh](README.zh.md) • [hi](README.hi.md) • [ru](README.ru.md))

The mobile shell uses Capacitor's web-native container model. The build
pipeline copies the same React bundle used by the local web server into
`mobile/www`, then Capacitor syncs that web directory into generated iOS
or Android native projects.

Commands:

- `npm run build:mobile` rebuilds `js/src/web/app.min.js` and writes
  `mobile/www`.
- `npm run mobile:sync` syncs `mobile/www` into already-generated
  native projects.
- `npm run mobile:ios` creates/syncs the iOS project if needed and opens
  it in Xcode.
- `npm run mobile:android` creates/syncs the Android project if needed
  and opens it in Android Studio.

The wrapper reads the Capacitor CLI range from `package.json` (currently
`@capacitor/cli@^9.1.0`). Use Node.js 26.13.1 or newer.

The WebView loads `discovery-shell.js` before the React bundle. Native
code or launch URLs can provide LAN server candidates through
`window.metaSovereignShell.discoveryCandidates`, `?server=...`, or the
`META_SOVEREIGN_DISCOVERY_CANDIDATES` global. The normal browser
discovery cascade then probes those candidates and falls back to local
offline storage when none answer.

On iOS and Android, **Settings → Server → Find nearby servers** searches for local
Bonjour advertisements on request. Tap a result to fill the address and
press **Use this server** to connect. See the [LAN advertisement setup](../docs/case-studies/issue-56/nearby-server-discovery.md#set-up-an-advertisement).

The bundled origins are `capacitor://localhost` on iOS and
`https://localhost` on Android. When serving a backend that the phone can
already reach over trusted HTTPS, add the app's origin to the server's
`--allow-origin` list and enter the backend URL in **Settings → Server**.
See [local server setup and security](../docs/LOCAL-SERVER-SECURITY.md#browser-and-transport-access)
for the origin policy and loopback listener defaults.

See the [mobile build and iOS distribution instructions](../docs/USER-GUIDE.md#mobile-and-development-builds) for simulator setup and signed distribution.
