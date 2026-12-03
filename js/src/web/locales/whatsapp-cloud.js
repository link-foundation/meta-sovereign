const translations = {
  en: {
    'chat.delivery.accepted': 'Accepted by WhatsApp · awaiting delivery status',
    'chat.delivery.delivered': 'Delivered',
    'chat.delivery.whatsappFailed': 'WhatsApp reported a delivery failure',
    'whatsapp.cloud.title': 'WhatsApp Business Cloud delivery',
    'whatsapp.cloud.loading': 'Checking callback status…',
    'whatsapp.cloud.unavailable': 'Callback status is unavailable.',
    'whatsapp.cloud.disabled':
      'Enable the callback in the local server configuration to receive messages from Meta.',
    'whatsapp.cloud.waiting':
      'Callback {path} is configured. This server is waiting for its first signed event.',
    'whatsapp.cloud.received':
      'Signed event accepted at {at}. Saved {count} new messages.',
    'whatsapp.cloud.reconciled':
      'Signed event accepted at {at}. Saved {count} new messages. Delivery states updated ({updated}).',
    'whatsapp.cloud.refresh': 'Refresh callback status',
  },
  ru: {
    'chat.delivery.accepted':
      'WhatsApp принял сообщение · статус доставки уточняется',
    'chat.delivery.delivered': 'Доставлено',
    'chat.delivery.whatsappFailed': 'WhatsApp сообщил об ошибке доставки',
    'whatsapp.cloud.title': 'Доставка WhatsApp Business Cloud',
    'whatsapp.cloud.loading': 'Проверяем состояние обработчика…',
    'whatsapp.cloud.unavailable': 'Состояние обработчика недоступно.',
    'whatsapp.cloud.disabled':
      'Чтобы получать сообщения от Meta, включите обработчик в настройках локального сервера.',
    'whatsapp.cloud.waiting':
      'Обработчик {path} настроен. Сервер ожидает первое подписанное событие.',
    'whatsapp.cloud.received':
      'Подписанное событие принято в {at}. Сохранено новых сообщений — {count}.',
    'whatsapp.cloud.reconciled':
      'Подписанное событие принято в {at}. Новых сообщений — {count}, обновлений доставки — {updated}.',
    'whatsapp.cloud.refresh': 'Обновить состояние обработчика',
  },
  zh: {
    'chat.delivery.accepted': 'WhatsApp 已接受 · 正在等待送达状态',
    'chat.delivery.delivered': '已送达',
    'chat.delivery.whatsappFailed': 'WhatsApp 报告送达失败',
    'whatsapp.cloud.title': 'WhatsApp Business Cloud 消息接收',
    'whatsapp.cloud.loading': '正在检查回调状态…',
    'whatsapp.cloud.unavailable': '无法获取回调状态。',
    'whatsapp.cloud.disabled':
      '在本地服务器配置中启用回调，即可接收 Meta 消息。',
    'whatsapp.cloud.waiting':
      '回调 {path} 已配置。此服务器正在等待首个签名事件。',
    'whatsapp.cloud.received':
      '已于 {at} 接收签名事件并保存 {count} 条新消息。',
    'whatsapp.cloud.reconciled':
      '已于 {at} 接收签名事件，保存 {count} 条新消息并更新 {updated} 条送达状态。',
    'whatsapp.cloud.refresh': '刷新回调状态',
  },
  hi: {
    'chat.delivery.accepted':
      'WhatsApp ने स्वीकार किया · डिलीवरी की स्थिति बाकी है',
    'chat.delivery.delivered': 'पहुँच गया',
    'chat.delivery.whatsappFailed':
      'WhatsApp के अनुसार संदेश की डिलीवरी विफल रही',
    'whatsapp.cloud.title': 'WhatsApp Business Cloud संदेश प्राप्ति',
    'whatsapp.cloud.loading': 'कॉलबैक की स्थिति जाँची जा रही है…',
    'whatsapp.cloud.unavailable': 'कॉलबैक की स्थिति उपलब्ध नहीं है।',
    'whatsapp.cloud.disabled':
      'Meta से संदेश पाने के लिए स्थानीय सर्वर के कॉन्फ़िगरेशन में कॉलबैक चालू करें।',
    'whatsapp.cloud.waiting':
      'कॉलबैक {path} कॉन्फ़िगर है। यह सर्वर पहले हस्ताक्षरित इवेंट की प्रतीक्षा कर रहा है।',
    'whatsapp.cloud.received':
      '{at} पर हस्ताक्षरित इवेंट स्वीकार किया गया। {count} नए संदेश सहेजे गए।',
    'whatsapp.cloud.reconciled':
      '{at} पर हस्ताक्षरित इवेंट स्वीकार किया गया। {count} नए संदेश सहेजे गए और {updated} डिलीवरी स्थितियाँ बदली गईं।',
    'whatsapp.cloud.refresh': 'कॉलबैक की स्थिति रीफ़्रेश करें',
  },
};

export const whatsAppCloudLocale = (locale) =>
  translations[locale] ?? translations.en;
