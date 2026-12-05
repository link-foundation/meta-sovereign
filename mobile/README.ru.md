# Мобильная оболочка (languages: [en](README.md) • [zh](README.zh.md) • [hi](README.hi.md) • ru)

Мобильная оболочка использует web-native модель Capacitor. Build
pipeline копирует тот же React bundle, который использует локальный web
server, в `mobile/www`, а затем Capacitor синхронизирует эту web
directory в сгенерированные iOS или Android native projects.

Команды:

- `npm run build:mobile` пересобирает `js/src/web/app.min.js` и пишет
  `mobile/www`.
- `npm run mobile:sync` синхронизирует `mobile/www` в уже
  сгенерированные native projects.
- `npm run mobile:ios` при необходимости создает/синхронизирует iOS
  project и открывает его в Xcode.
- `npm run mobile:android` при необходимости создает/синхронизирует
  Android project и открывает его в Android Studio.

Wrapper читает диапазон версий Capacitor CLI из `package.json` (сейчас
`@capacitor/cli@^9.1.0`). Используйте Node.js 26.13.1 или новее.

WebView загружает `discovery-shell.js` перед React bundle. Native code
или launch URLs могут передать LAN server candidates через
`window.metaSovereignShell.discoveryCandidates`, `?server=...` или
global `META_SOVEREIGN_DISCOVERY_CANDIDATES`. Обычный browser discovery
cascade затем проверяет эти candidates и возвращается к local offline
storage, если ни один сервер не отвечает.

На iOS и Android **Настройки → Сервер → Найти серверы поблизости** запускает поиск
объявлений Bonjour. Выберите адрес и примените его для подключения.
См. [настройку объявления в локальной сети](../docs/case-studies/issue-56/nearby-server-discovery.md#set-up-an-advertisement).

Приложение использует origin `capacitor://localhost` на iOS и
`https://localhost` на Android. Если сервер уже доступен с телефона по
доверенному HTTPS, добавьте origin приложения в список `--allow-origin` на
сервере и введите его URL в **Настройки → Сервер**. Правила доступа и
настройки loopback описаны в [руководстве по безопасности локального сервера](../docs/LOCAL-SERVER-SECURITY.md#browser-and-transport-access).

Настройка симулятора и распространение подписанной сборки описаны в [инструкции по мобильной сборке и распространению для iOS](../docs/USER-GUIDE.md#mobile-and-development-builds).
