# 移动外壳 (languages: [en](README.md) • zh • [hi](README.hi.md) • [ru](README.ru.md))

移动外壳使用 Capacitor 的 web-native 容器模型。构建流程会把本地 Web
服务器使用的同一个 React bundle 复制到 `mobile/www`，然后 Capacitor
将这个 Web 目录同步到生成的 iOS 或 Android 原生项目中。

命令：

- `npm run build:mobile` 重新构建 `js/src/web/app.min.js` 并写入
  `mobile/www`。
- `npm run mobile:sync` 将 `mobile/www` 同步到已经生成的原生项目。
- `npm run mobile:ios` 在需要时创建/同步 iOS 项目，并用 Xcode 打开。
- `npm run mobile:android` 在需要时创建/同步 Android 项目，并用 Android
  Studio 打开。

包装层从 `package.json` 读取 Capacitor CLI 版本范围（当前为
`@capacitor/cli@^9.1.0`）。请使用 Node.js 26.13.1 或更高版本。

WebView 会先加载 `discovery-shell.js`，再加载 React bundle。原生代码或启
动 URL 可以通过 `window.metaSovereignShell.discoveryCandidates`、
`?server=...` 或 `META_SOVEREIGN_DISCOVERY_CANDIDATES` 全局变量提供 LAN
服务器候选。普通浏览器的发现级联随后会探测这些候选，并在没有服务器响应
时回退到本地离线存储。

在 iOS 和 Android 上，打开 **设置 → 服务器 → 查找附近的服务器** 即可搜索本地
Bonjour 广播。选择地址后，点击使用此服务器进行连接。
请参阅[局域网广播设置](../docs/case-studies/issue-56/nearby-server-discovery.md#set-up-an-advertisement)。

iOS 应用的来源是 `capacitor://localhost`，Android 应用的来源是
`https://localhost`。如果手机已能通过受信任的 HTTPS 访问后端，请在服务器的
`--allow-origin` 列表中添加应用的来源，然后在 **设置 → 服务器** 中输入后端网址。
来源策略和默认的回环监听设置请参阅[本地服务器安全说明](../docs/LOCAL-SERVER-SECURITY.md#browser-and-transport-access)。

模拟器设置和签名分发请参阅[移动端构建与 iOS 分发说明](../docs/USER-GUIDE.md#mobile-and-development-builds)。
