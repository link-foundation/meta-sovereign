const translations = {
  en: {
    'whatsapp.cloud.title': 'WhatsApp Business Cloud delivery',
    'whatsapp.cloud.loading': 'Checking callback status…',
    'whatsapp.cloud.unavailable': 'Callback status is unavailable.',
    'whatsapp.cloud.disabled':
      'Enable the callback in the local server configuration to receive messages from Meta.',
    'whatsapp.cloud.waiting':
      'Callback {path} is configured. This server is waiting for its first signed event.',
    'whatsapp.cloud.received':
      'Signed event accepted at {at}. Saved {count} new messages.',
    'whatsapp.cloud.refresh': 'Refresh callback status',
  },
  ru: {
    'whatsapp.cloud.title': 'Доставка WhatsApp Business Cloud',
    'whatsapp.cloud.loading': 'Проверяем состояние обработчика…',
    'whatsapp.cloud.unavailable': 'Состояние обработчика недоступно.',
    'whatsapp.cloud.disabled':
      'Чтобы получать сообщения от Meta, включите обработчик в настройках локального сервера.',
    'whatsapp.cloud.waiting':
      'Обработчик {path} настроен. Сервер ожидает первое подписанное событие.',
    'whatsapp.cloud.received':
      'Подписанное событие принято в {at}. Сохранено новых сообщений — {count}.',
    'whatsapp.cloud.refresh': 'Обновить состояние обработчика',
  },
  zh: {
    'whatsapp.cloud.title': 'WhatsApp Business Cloud 消息接收',
    'whatsapp.cloud.loading': '正在检查回调状态…',
    'whatsapp.cloud.unavailable': '无法获取回调状态。',
    'whatsapp.cloud.disabled':
      '在本地服务器配置中启用回调，即可接收 Meta 消息。',
    'whatsapp.cloud.waiting':
      '回调 {path} 已配置。此服务器正在等待首个签名事件。',
    'whatsapp.cloud.received':
      '已于 {at} 接收签名事件并保存 {count} 条新消息。',
    'whatsapp.cloud.refresh': '刷新回调状态',
  },
  hi: {
    'whatsapp.cloud.title': 'WhatsApp Business Cloud संदेश प्राप्ति',
    'whatsapp.cloud.loading': 'कॉलबैक की स्थिति जाँची जा रही है…',
    'whatsapp.cloud.unavailable': 'कॉलबैक की स्थिति उपलब्ध नहीं है।',
    'whatsapp.cloud.disabled':
      'Meta से संदेश पाने के लिए स्थानीय सर्वर के कॉन्फ़िगरेशन में कॉलबैक चालू करें।',
    'whatsapp.cloud.waiting':
      'कॉलबैक {path} कॉन्फ़िगर है। यह सर्वर पहले हस्ताक्षरित इवेंट की प्रतीक्षा कर रहा है।',
    'whatsapp.cloud.received':
      '{at} पर हस्ताक्षरित इवेंट स्वीकार किया गया। {count} नए संदेश सहेजे गए।',
    'whatsapp.cloud.refresh': 'कॉलबैक की स्थिति रीफ़्रेश करें',
  },
};

export const whatsAppCloudLocale = (locale) =>
  translations[locale] ?? translations.en;
