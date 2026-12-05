const dictionaries = {
  en: {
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
