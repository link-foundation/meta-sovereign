const dictionaries = {
  en: {
    'webMode.mobileTitle': 'Working offline',
    'webMode.mobileBody':
      'You can use data saved on this device. Connect to Meta Sovereign on another computer to import messages, run automations, or sync across devices.',
    'webMode.mobileNotFound':
      'The app still could not connect. Check that the server is running and reachable from this device. The app will keep trying.',
    'settings.replication.connecting': 'Connecting to the data server peer…',
    'settings.replication.connected': 'Data server peer connection open.',
    'settings.replication.waiting':
      'Waiting to reconnect to the data server peer.',
    'settings.replication.unavailable': 'Data server peer status unavailable.',
    'guide.nearbyServers.search': 'Find nearby servers',
    'guide.nearbyServers.searching': 'Looking for servers on this network…',
    'guide.nearbyServers.results':
      'Choose an address, then apply it to connect.',
    'guide.nearbyServers.empty': 'No nearby servers found.',
    'guide.nearbyServers.failed':
      'Nearby search is unavailable. Check Local Network access or enter the server address.',
    'guide.localServer.overrideHint':
      'Enter a server address to use it for this app. If that server is unavailable, the app stays offline until it reconnects or you restore automatic discovery.',
    'guide.localServer.automatic': 'Restore automatic discovery',
    'guide.localServer.resetFailure':
      'The browser could not clear the saved server address.',
    'settings.browserWorker.title': 'Browser worker',
    'settings.browserWorker.hint':
      'Send browser review inputs to another device. This tab keeps its current data connection. Use a worker address and key you control.',
    'settings.browserWorker.address': 'Worker address',
    'settings.browserWorker.key': 'Worker key',
    'settings.browserWorker.configured':
      'Worker configured for this tab at {origin}.',
    'settings.browserWorker.connect': 'Connect worker',
    'settings.browserWorker.checking': 'Checking worker…',
    'settings.browserWorker.disconnect': 'Disconnect worker',
    'settings.browserWorker.invalid':
      'Enter an HTTPS origin and a 64-character lowercase hexadecimal key.',
    'settings.browserWorker.keyRejected': 'The worker rejected this key.',
    'settings.browserWorker.unreachable':
      'Could not verify the worker. Check its address, certificate, allowed origin and server status.',
    'settings.browserWorker.storageFailed':
      'Could not save this tab’s worker connection.',
    'settings.connection.title': 'Connection recovery',
    'settings.connection.browserOnly':
      'Offer browser-only mode after connecting a server or Telegram',
    'settings.connection.hint':
      'Off by default. Temporary disconnects keep your place, retry loading and resume queued messages automatically.',
    'settings.connection.peerSync': 'Sync records with other browsers',
    'settings.connection.peerSyncHint':
      'Turn this off to keep using the server without browser-to-browser sync. Records already stored here stay available.',
    'settings.connection.peerSyncFailed':
      'Could not save the browser sync setting.',
  },
  hi: {
    'webMode.mobileTitle': 'ऑफ़लाइन मोड',
    'webMode.mobileBody':
      'आप इस डिवाइस पर सहेजे गए डेटा का उपयोग कर सकते हैं। संदेश इम्पोर्ट करने, ऑटोमेशन चलाने या डिवाइसों के बीच सिंक करने के लिए किसी दूसरे कंप्यूटर पर चल रहे Meta Sovereign से कनेक्ट करें।',
    'webMode.mobileNotFound':
      'ऐप अभी भी कनेक्ट नहीं हो पाया। जाँचें कि सर्वर चल रहा है और इस डिवाइस से उस तक पहुँचा जा सकता है। ऐप कोशिश जारी रखेगा।',
    'settings.replication.connecting': 'दूसरे डेटा सर्वर से जुड़ रहे हैं…',
    'settings.replication.connected': 'दूसरे डेटा सर्वर से कनेक्शन खुला है।',
    'settings.replication.waiting': 'दूसरे डेटा सर्वर से फिर जुड़ने की प्रतीक्षा है।',
    'settings.replication.unavailable':
      'दूसरे डेटा सर्वर के कनेक्शन की स्थिति उपलब्ध नहीं है।',
    'guide.nearbyServers.search': 'आस-पास के सर्वर खोजें',
    'guide.nearbyServers.searching': 'इस नेटवर्क पर सर्वर खोजे जा रहे हैं…',
    'guide.nearbyServers.results': 'कनेक्ट करने के लिए पता चुनें और उसे लागू करें।',
    'guide.nearbyServers.empty': 'आस-पास कोई सर्वर नहीं मिला।',
    'guide.nearbyServers.failed':
      'आस-पास की खोज उपलब्ध नहीं है। स्थानीय नेटवर्क की अनुमति जाँचें या सर्वर का पता दर्ज करें।',
    'guide.localServer.overrideHint':
      'इस ऐप के लिए सर्वर का पता डालें। अगर सर्वर उपलब्ध नहीं है, तो ऐप दोबारा जुड़ने या अपने आप सर्वर खोजने की सुविधा बहाल करने तक ऑफ़लाइन रहेगा।',
    'guide.localServer.automatic': 'अपने आप सर्वर खोजना बहाल करें',
    'guide.localServer.resetFailure': 'ब्राउज़र सहेजा गया सर्वर पता हटा नहीं सका।',
    'settings.browserWorker.title': 'ब्राउज़र वर्कर',
    'settings.browserWorker.hint':
      'ब्राउज़र समीक्षा का इनपुट दूसरे डिवाइस को भेजें। इस टैब का मौजूदा डेटा कनेक्शन बना रहेगा। अपना वर्कर पता और कुंजी इस्तेमाल करें।',
    'settings.browserWorker.address': 'वर्कर का पता',
    'settings.browserWorker.key': 'वर्कर की कुंजी',
    'settings.browserWorker.configured': 'इस टैब के लिए वर्कर {origin} पर सेट है।',
    'settings.browserWorker.connect': 'वर्कर कनेक्ट करें',
    'settings.browserWorker.checking': 'वर्कर की जाँच हो रही है…',
    'settings.browserWorker.disconnect': 'वर्कर डिस्कनेक्ट करें',
    'settings.browserWorker.invalid':
      'HTTPS का मूल पता और 64 छोटे हेक्साडेसिमल अक्षरों की कुंजी डालें।',
    'settings.browserWorker.keyRejected': 'वर्कर ने यह कुंजी अस्वीकार कर दी।',
    'settings.browserWorker.unreachable':
      'वर्कर की पुष्टि नहीं हुई। पता, प्रमाणपत्र, अनुमत मूल पता और सर्वर की स्थिति जाँचें।',
    'settings.browserWorker.storageFailed':
      'इस टैब का वर्कर कनेक्शन सेव नहीं हो सका।',
    'settings.connection.title': 'कनेक्शन बहाली',
    'settings.connection.browserOnly':
      'सर्वर या Telegram से जुड़ने के बाद केवल ब्राउज़र मोड का विकल्प दें',
    'settings.connection.hint':
      'डिफ़ॉल्ट रूप से बंद। कनेक्शन टूटने पर वर्तमान पेज बना रहता है, लोडिंग फिर होती है और कतार के संदेश अपने आप भेजे जाते हैं।',
    'settings.connection.peerSync': 'अन्य ब्राउज़र के साथ रिकॉर्ड सिंक करें',
    'settings.connection.peerSyncHint':
      'ब्राउज़र के बीच सिंक किए बिना सर्वर इस्तेमाल करने के लिए इसे बंद करें। यहाँ पहले से सेव रिकॉर्ड उपलब्ध रहेंगे।',
    'settings.connection.peerSyncFailed': 'ब्राउज़र सिंक की सेटिंग सेव नहीं हो सकी।',
  },
  ru: {
    'webMode.mobileTitle': 'Автономный режим',
    'webMode.mobileBody':
      'Можно работать с данными, сохранёнными на этом устройстве. Подключитесь к Meta Sovereign на другом компьютере, чтобы импортировать сообщения, запускать автоматизации или синхронизировать данные между устройствами.',
    'webMode.mobileNotFound':
      'Подключиться не удалось. Проверьте, что сервер запущен и доступен с этого устройства. Приложение продолжит попытки.',
    'settings.replication.connecting': 'Подключаемся к другому серверу данных…',
    'settings.replication.connected':
      'Соединение с другим сервером данных открыто.',
    'settings.replication.waiting':
      'Ожидаем повторного подключения к другому серверу данных.',
    'settings.replication.unavailable':
      'Состояние соединения с другим сервером данных недоступно.',
    'guide.nearbyServers.search': 'Найти серверы поблизости',
    'guide.nearbyServers.searching': 'Ищем серверы в этой сети…',
    'guide.nearbyServers.results':
      'Выберите адрес и примените его для подключения.',
    'guide.nearbyServers.empty': 'Серверы поблизости не найдены.',
    'guide.nearbyServers.failed':
      'Поиск недоступен. Проверьте доступ к локальной сети или введите адрес сервера.',
    'guide.localServer.overrideHint':
      'Введите адрес сервера для этого приложения. Если сервер недоступен, приложение будет работать без сети до восстановления связи или включения автоматического поиска.',
    'guide.localServer.automatic': 'Восстановить автоматический поиск',
    'guide.localServer.resetFailure':
      'Браузер не смог удалить сохранённый адрес сервера.',
    'settings.browserWorker.title': 'Браузерный воркер',
    'settings.browserWorker.hint':
      'Отправляйте данные для проверки в браузере на другое устройство. Текущий источник данных вкладки сохраняется. Используйте адрес и ключ своего воркера.',
    'settings.browserWorker.address': 'Адрес воркера',
    'settings.browserWorker.key': 'Ключ воркера',
    'settings.browserWorker.configured':
      'Для этой вкладки настроен воркер по адресу {origin}.',
    'settings.browserWorker.connect': 'Подключить воркер',
    'settings.browserWorker.checking': 'Проверяем воркер…',
    'settings.browserWorker.disconnect': 'Отключить воркер',
    'settings.browserWorker.invalid':
      'Введите HTTPS-адрес без пути и ключ из 64 строчных шестнадцатеричных символов.',
    'settings.browserWorker.keyRejected': 'Воркер отклонил этот ключ.',
    'settings.browserWorker.unreachable':
      'Не удалось проверить воркер. Проверьте адрес, сертификат, разрешённый источник и состояние сервера.',
    'settings.browserWorker.storageFailed':
      'Не удалось сохранить подключение воркера для этой вкладки.',
    'settings.connection.title': 'Восстановление соединения',
    'settings.connection.browserOnly':
      'Предлагать режим браузера после подключения сервера или Telegram',
    'settings.connection.hint':
      'По умолчанию выключено. При временном разрыве сохраняется текущий экран, загрузка повторяется, сообщения из очереди отправляются автоматически.',
    'settings.connection.peerSync':
      'Синхронизировать записи с другими браузерами',
    'settings.connection.peerSyncHint':
      'Отключите этот параметр, чтобы продолжить работу с сервером без синхронизации между браузерами. Уже сохранённые здесь записи останутся доступны.',
    'settings.connection.peerSyncFailed':
      'Не удалось сохранить настройку синхронизации браузера.',
  },
  zh: {
    'webMode.mobileTitle': '离线使用',
    'webMode.mobileBody':
      '你可以使用保存在此设备上的数据。连接到另一台计算机上的 Meta Sovereign 后，可以导入消息、运行自动化任务或在设备间同步数据。',
    'webMode.mobileNotFound':
      '应用仍无法连接。请检查服务器是否正在运行，以及此设备能否访问服务器。应用会继续尝试。',
    'settings.replication.connecting': '正在连接另一台数据服务器…',
    'settings.replication.connected': '与另一台数据服务器的连接已建立。',
    'settings.replication.waiting': '正在等待重新连接另一台数据服务器。',
    'settings.replication.unavailable':
      '无法获取与另一台数据服务器的连接状态。',
    'guide.nearbyServers.search': '查找附近的服务器',
    'guide.nearbyServers.searching': '正在此网络中查找服务器…',
    'guide.nearbyServers.results': '选择地址，然后应用以连接。',
    'guide.nearbyServers.empty': '未找到附近的服务器。',
    'guide.nearbyServers.failed':
      '无法搜索附近的服务器。请检查本地网络权限或输入服务器地址。',
    'guide.localServer.overrideHint':
      '输入此应用要连接的服务器地址。如果服务器不可用，应用将保持离线，直到重新连接或恢复自动发现。',
    'guide.localServer.automatic': '恢复自动发现',
    'guide.localServer.resetFailure': '浏览器无法清除已保存的服务器地址。',
    'settings.browserWorker.title': '浏览器工作端',
    'settings.browserWorker.hint':
      '将浏览器审核的输入发送到另一台设备。此标签页继续使用当前数据连接。请使用你控制的工作端地址和密钥。',
    'settings.browserWorker.address': '工作端地址',
    'settings.browserWorker.key': '工作端密钥',
    'settings.browserWorker.configured': '此标签页已配置工作端 {origin}。',
    'settings.browserWorker.connect': '连接工作端',
    'settings.browserWorker.checking': '正在检查工作端…',
    'settings.browserWorker.disconnect': '断开工作端',
    'settings.browserWorker.invalid':
      '请输入 HTTPS 源地址和 64 位小写十六进制密钥。',
    'settings.browserWorker.keyRejected': '工作端拒绝了此密钥。',
    'settings.browserWorker.unreachable':
      '无法验证工作端。请检查地址、证书、允许的来源和服务器状态。',
    'settings.browserWorker.storageFailed': '无法保存此标签页的工作端连接。',
    'settings.connection.title': '连接恢复',
    'settings.connection.browserOnly':
      '连接过服务器或 Telegram 后仍提供纯浏览器模式',
    'settings.connection.hint':
      '默认关闭。暂时断开时保留当前页面，自动重试加载，并继续发送排队的消息。',
    'settings.connection.peerSync': '与其他浏览器同步记录',
    'settings.connection.peerSyncHint':
      '关闭后仍可使用服务器，但浏览器之间不会同步。已保存在此处的记录仍可使用。',
    'settings.connection.peerSyncFailed': '无法保存浏览器同步设置。',
  },
};

export const connectionSettingsLocale = (locale) => dictionaries[locale];
