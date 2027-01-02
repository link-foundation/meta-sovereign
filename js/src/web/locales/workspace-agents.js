const labels = {
  en: {
    title: 'Agent Commander',
    thread: 'Agent conversation',
    new: 'New thread',
    close: 'Close',
    you: 'You',
    tool: 'Agent CLI',
    model: 'Model ID (optional)',
    prompt: 'Ask the agent',
    pending: 'Waiting for a reply…',
    check: 'Checking local configuration…',
    setup:
      'Use the local app with MS_AGENT_COMMANDER and MS_AGENT_WORKSPACE configured on its server.',
    hint: 'Read-only mode. The selected provider receives this thread on each send and may read workspace files. Threads last until you reload or lock the app.',
    uncertain:
      'No confirmed reply. Check the tool, model and sign-in. Sending again could duplicate the request.',
  },
  ru: {
    title: 'Агенты · Agent Commander',
    thread: 'Беседа с агентом',
    new: 'Новая беседа',
    close: 'Закрыть',
    you: 'Вы',
    tool: 'CLI агента',
    model: 'ID модели (необязательно)',
    prompt: 'Спросите агента',
    pending: 'Ждём ответа…',
    check: 'Проверяем локальную конфигурацию…',
    setup:
      'Используйте локальное приложение. Задайте MS_AGENT_COMMANDER и MS_AGENT_WORKSPACE на сервере.',
    hint: 'Только чтение. При отправке выбранный провайдер получает всю беседу и может читать файлы проекта. Беседы хранятся до перезагрузки или блокировки приложения.',
    uncertain:
      'Ответ не подтверждён. Проверьте инструмент, модель и авторизацию. Повторная отправка может создать дубликат.',
  },
  zh: {
    title: '智能体 · Agent Commander',
    thread: '智能体对话',
    new: '新建对话',
    close: '关闭',
    you: '你',
    tool: '智能体命令行工具',
    model: '模型 ID（可选）',
    prompt: '向智能体提问',
    pending: '正在等待回复…',
    check: '正在检查本地配置…',
    setup:
      '请使用本地应用，并在服务器上配置 MS_AGENT_COMMANDER 和 MS_AGENT_WORKSPACE。',
    hint: '只读模式。每次发送时，所选服务商会收到完整对话，并可能读取工作区文件。重新加载或锁定应用后，对话将被清除。',
    uncertain:
      '未确认回复。请检查工具、模型和登录状态。重新发送可能造成重复请求。',
  },
  hi: {
    title: 'एजेंट · Agent Commander',
    thread: 'एजेंट से बातचीत',
    new: 'नई बातचीत',
    close: 'बंद करें',
    you: 'आप',
    tool: 'एजेंट CLI',
    model: 'मॉडल आईडी (वैकल्पिक)',
    prompt: 'एजेंट से पूछें',
    pending: 'उत्तर की प्रतीक्षा है…',
    check: 'स्थानीय सेटिंग जाँची जा रही हैं…',
    setup:
      'स्थानीय ऐप के सर्वर पर MS_AGENT_COMMANDER और MS_AGENT_WORKSPACE सेट करें।',
    hint: 'केवल पढ़ने का मोड। हर बार भेजने पर चुने हुए प्रदाता को पूरी बातचीत मिलती है और वह कार्यक्षेत्र की फ़ाइलें पढ़ सकता है। ऐप दोबारा लोड या लॉक होने पर बातचीत मिट जाती है।',
    uncertain:
      'उत्तर की पुष्टि नहीं हुई। टूल, मॉडल और साइन-इन जाँचें। फिर से भेजने पर अनुरोध दोहराया जा सकता है।',
  },
};

export const workspaceAgentsLocale = (language) =>
  Object.fromEntries(
    Object.entries(labels[language]).map(([key, value]) => [
      `agents.${key}`,
      value,
    ])
  );
