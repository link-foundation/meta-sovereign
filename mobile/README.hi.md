# मोबाइल शेल (languages: [en](README.md) • [zh](README.zh.md) • hi • [ru](README.ru.md))

मोबाइल शेल Capacitor के web-native container model का उपयोग करता है।
Build pipeline वही React bundle, जिसे local web server उपयोग करता है,
`mobile/www` में copy करती है। इसके बाद Capacitor उस web directory को
generated iOS या Android native projects में sync करता है।

Commands:

- `npm run build:mobile` `js/src/web/app.min.js` को rebuild करता है और
  `mobile/www` लिखता है।
- `npm run mobile:sync` `mobile/www` को पहले से बने native projects में
  sync करता है।
- `npm run mobile:ios` जरूरत पड़ने पर iOS project बनाता/sync करता है और
  उसे Xcode में खोलता है।
- `npm run mobile:android` जरूरत पड़ने पर Android project बनाता/sync
  करता है और उसे Android Studio में खोलता है।

Wrapper `package.json` से Capacitor CLI range पढ़ता है (वर्तमान में
`@capacitor/cli@^9.1.0`)। Node.js 26.13.1 या नया संस्करण इस्तेमाल करें।

WebView React bundle से पहले `discovery-shell.js` load करता है। Native
code या launch URL LAN server candidates को
`window.metaSovereignShell.discoveryCandidates`, `?server=...` या
`META_SOVEREIGN_DISCOVERY_CANDIDATES` global से दे सकते हैं। Normal
browser discovery cascade उन candidates को probe करता है और कोई server
उत्तर न दे तो local offline storage पर fallback करता है।

iOS और Android पर **सेटिंग्स → सर्वर → आस-पास के सर्वर खोजें** से स्थानीय Bonjour
विज्ञापन खोजें। पता चुनें और कनेक्ट करने के लिए उसे लागू करें।
[LAN विज्ञापन सेटअप](../docs/case-studies/issue-56/nearby-server-discovery.md#set-up-an-advertisement) देखें।

iOS ऐप का origin `capacitor://localhost` है और Android ऐप का origin
`https://localhost` है। अगर फ़ोन पहले से किसी भरोसेमंद HTTPS बैकएंड तक पहुँच
सकता है, तो सर्वर की `--allow-origin` सूची में ऐप का origin जोड़ें और
**Settings → Server** में बैकएंड का URL भरें। Origin नीति और डिफ़ॉल्ट loopback
listener के लिए [स्थानीय सर्वर की सुरक्षा](../docs/LOCAL-SERVER-SECURITY.md#browser-and-transport-access) देखें।

सिम्युलेटर सेटअप और हस्ताक्षरित वितरण के लिए [मोबाइल बिल्ड और iOS वितरण निर्देश](../docs/USER-GUIDE.md#mobile-and-development-builds) देखें।
