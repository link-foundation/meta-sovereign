const entries = {
  en: {
    title: 'HH sign-in browser',
    hint: 'Use the selected slot to sign in or complete CAPTCHA yourself. End manual sign-in before reading vacancies. Login is not verified automatically; cookies stay in this workspace’s private browser profile. The window closes after 30 minutes.',
    keepOption: 'Offer to keep this sign-in browser open for reuse',
    idleMinutes:
      'Configured idle timeout is {count, plural, one {# minute} other {# minutes}}.',
    idleSeconds:
      'Configured idle timeout is {count, plural, one {# second} other {# seconds}}.',
    release: 'End sign-in and keep browser open',
    handoffPage:
      'Return to an HH vacancy, search or résumé list with any forms and verification prompts closed before keeping the browser open.',
    retained:
      'The browser was left open for reuse in this slot. Authentication remains unverified.',
    'handoff-failed':
      'Browser handoff is unconfirmed. The slot remains reserved. Use Close to recover.',
    open: 'Open sign-in browser',
    close: 'Close sign-in browser',
    reload: 'Check browser state',
    none: 'No sign-in window has been opened.',
    unknown:
      'Browser state is not confirmed. Check its state before opening another window.',
    opening: 'Opening the visible browser.',
    'browser-open':
      'The browser is open for manual sign-in. Authentication is unverified.',
    'close-failed':
      'Browser closure is unconfirmed. The slot remains reserved; close it again.',
    closed: 'The sign-in browser is closed. Authentication remains unverified.',
    crashed: 'The sign-in tab crashed. Authentication remains unverified.',
    disconnected:
      'The connection to the sign-in browser ended. Authentication remains unverified.',
    expired: 'The sign-in window expired and closed.',
    cancelled: 'The sign-in browser was stopped.',
    failed: 'The sign-in browser could not open.',
    interrupted:
      'The sign-in request was interrupted. It will not reopen automatically.',
    visible:
      'Choose Visible browser for manual sign-in, or change the saved visibility preference.',
    retainedHeadless:
      'A headless browser already uses this slot. Choose another slot or wait for that browser to close.',
    error:
      'This operation was not confirmed. Check browser state; opening is never replayed.',
    'attention.waiting': 'Finish manual HeadHunter sign-in in {slot}.',
    'attention.notification':
      'A HeadHunter browser is open for manual sign-in.',
  },
  ru: {
    title: 'Браузер входа HH',
    hint: 'Войдите или пройдите CAPTCHA самостоятельно в выбранном слоте. Завершите ручной вход перед чтением вакансий. Вход автоматически не проверяется; cookies хранятся в личном профиле браузера этого рабочего пространства. Окно закроется через 30 минут.',
    keepOption:
      'Разрешить оставить браузер входа открытым для повторного использования',
    idleMinutes:
      'Настроенный тайм-аут простоя составляет {count, plural, one {# минуту} few {# минуты} many {# минут} other {# минуты}}.',
    idleSeconds:
      'Настроенный тайм-аут простоя составляет {count, plural, one {# секунду} few {# секунды} many {# секунд} other {# секунды}}.',
    release: 'Завершить вход и оставить браузер открытым',
    handoffPage:
      'Вернитесь к вакансии, поиску или списку резюме HH и закройте формы и окна проверки.',
    retained:
      'Браузер оставлен открытым для повторного использования в этом слоте. Авторизация остаётся непроверенной.',
    'handoff-failed':
      'Передача браузера не подтверждена. Слот остаётся занят. Нажмите «Закрыть браузер входа».',
    open: 'Открыть браузер входа',
    close: 'Закрыть браузер входа',
    reload: 'Проверить состояние браузера',
    none: 'Окно входа ещё не открывалось.',
    unknown:
      'Состояние браузера не подтверждено. Проверьте его перед открытием нового окна.',
    opening: 'Открывается видимый браузер.',
    'browser-open':
      'Браузер открыт для ручного входа. Авторизация не проверена.',
    'close-failed':
      'Закрытие не подтверждено. Слот остаётся занят; повторите закрытие.',
    closed: 'Браузер входа закрыт. Авторизация остаётся непроверенной.',
    crashed: 'Вкладка входа завершилась с ошибкой. Авторизация не проверена.',
    disconnected:
      'Связь с браузером входа прервалась. Авторизация не проверена.',
    expired: 'Время входа истекло, окно закрыто.',
    cancelled: 'Браузер входа остановлен.',
    failed: 'Не удалось открыть браузер входа.',
    interrupted: 'Запрос входа прерван. Окно не откроется автоматически.',
    visible:
      'Выберите видимый браузер для ручного входа или измените сохранённую настройку видимости.',
    retainedHeadless:
      'Этот слот уже занят браузером без окна. Выберите другой слот или дождитесь закрытия браузера.',
    error:
      'Операция не подтверждена. Проверьте состояние браузера; открытие не повторяется автоматически.',
    'attention.waiting': 'Завершите ручной вход в HeadHunter в слоте {slot}.',
    'attention.notification': 'Открыт браузер для ручного входа в HeadHunter.',
  },
  zh: {
    title: 'HH 登录浏览器',
    hint: '请在所选槽位中自行登录或完成验证码。读取职位前请结束手动登录。系统不会自动验证登录；Cookie 保留在此工作区的私有浏览器配置中。窗口将在 30 分钟后关闭。',
    keepOption: '允许保留登录浏览器以便复用',
    idleMinutes: '已配置的空闲超时为 {count, plural, other {# 分钟}}。',
    idleSeconds: '已配置的空闲超时为 {count, plural, other {# 秒}}。',
    release: '结束手动登录并保持浏览器开启',
    handoffPage:
      '请返回 HH 职位、搜索或简历列表，并关闭表单及验证提示，然后再保留浏览器。',
    retained: '浏览器已保持开启，可在此槽位复用。身份验证仍未确认。',
    'handoff-failed':
      '浏览器交接尚未确认。槽位仍被保留，请选择关闭登录浏览器。',
    open: '打开登录浏览器',
    close: '关闭登录浏览器',
    reload: '检查浏览器状态',
    none: '尚未打开登录窗口。',
    unknown: '浏览器状态未确认。打开新窗口前请先检查。',
    opening: '正在打开可见浏览器。',
    'browser-open': '浏览器已打开，可手动登录。身份验证尚未确认。',
    'close-failed': '尚未确认浏览器已关闭。槽位仍被保留，请再次关闭。',
    closed: '登录浏览器已关闭。身份验证仍未确认。',
    crashed: '登录标签页已崩溃。身份验证仍未确认。',
    disconnected: '与登录浏览器的连接已断开。身份验证仍未确认。',
    expired: '登录窗口已到期并关闭。',
    cancelled: '登录浏览器已停止。',
    failed: '无法打开登录浏览器。',
    interrupted: '登录请求已中断，不会自动重新打开。',
    visible: '请为手动登录选择可见浏览器，或修改已保存的可见性设置。',
    retainedHeadless:
      '此槽位已被无头浏览器占用。请选择其他槽位，或等待该浏览器关闭。',
    error: '操作尚未确认。请检查浏览器状态；系统不会重放打开请求。',
    'attention.waiting': '请在 {slot} 槽位完成 HeadHunter 手动登录。',
    'attention.notification': '已打开浏览器，可手动登录 HeadHunter。',
  },
  hi: {
    title: 'HH साइन-इन ब्राउज़र',
    hint: 'चुने स्लॉट में स्वयं साइन इन करें या CAPTCHA पूरा करें। रिक्तियाँ पढ़ने से पहले मैन्युअल साइन-इन समाप्त करें। लॉगिन अपने आप सत्यापित नहीं होता; कुकी इस कार्यक्षेत्र की निजी ब्राउज़र प्रोफ़ाइल में रहती हैं। विंडो 30 मिनट बाद बंद होगी।',
    keepOption: 'दोबारा उपयोग के लिए साइन-इन ब्राउज़र खुला रखने की अनुमति दें',
    idleMinutes:
      'कॉन्फ़िगर की गई निष्क्रिय समय सीमा {count, plural, other {# मिनट}} है।',
    idleSeconds:
      'कॉन्फ़िगर की गई निष्क्रिय समय सीमा {count, plural, other {# सेकंड}} है।',
    release: 'साइन-इन समाप्त करें और ब्राउज़र खुला रखें',
    handoffPage:
      'ब्राउज़र खुला रखने से पहले किसी HH रिक्ति, खोज या रिज़्यूमे सूची पर लौटें और फ़ॉर्म तथा सत्यापन संदेश बंद करें।',
    retained:
      'इस स्लॉट में दोबारा उपयोग के लिए ब्राउज़र खुला रखा गया। प्रमाणीकरण अभी अपुष्ट है।',
    'handoff-failed':
      'ब्राउज़र सौंपने की पुष्टि नहीं हुई। स्लॉट आरक्षित है। साइन-इन ब्राउज़र बंद करें।',
    open: 'साइन-इन ब्राउज़र खोलें',
    close: 'साइन-इन ब्राउज़र बंद करें',
    reload: 'ब्राउज़र स्थिति जाँचें',
    none: 'साइन-इन विंडो अभी नहीं खोली गई है।',
    unknown:
      'ब्राउज़र स्थिति अपुष्ट है। दूसरी विंडो खोलने से पहले स्थिति जाँचें।',
    opening: 'दृश्य ब्राउज़र खुल रहा है।',
    'browser-open':
      'ब्राउज़र मैन्युअल साइन-इन के लिए खुला है। प्रमाणीकरण अपुष्ट है।',
    'close-failed':
      'ब्राउज़र बंद होने की पुष्टि नहीं हुई। स्लॉट आरक्षित है; फिर बंद करें।',
    closed: 'साइन-इन ब्राउज़र बंद है। प्रमाणीकरण अभी अपुष्ट है।',
    crashed: 'साइन-इन टैब क्रैश हो गया। प्रमाणीकरण अभी अपुष्ट है।',
    disconnected:
      'साइन-इन ब्राउज़र से कनेक्शन टूट गया है। प्रमाणीकरण अभी अपुष्ट है।',
    expired: 'साइन-इन की अवधि पूरी हुई और विंडो बंद हो गई।',
    cancelled: 'साइन-इन ब्राउज़र रोक दिया गया।',
    failed: 'साइन-इन ब्राउज़र नहीं खुल सका।',
    interrupted: 'साइन-इन अनुरोध बाधित हुआ। यह अपने आप फिर नहीं खुलेगा।',
    visible:
      'मैन्युअल साइन-इन के लिए दृश्य ब्राउज़र चुनें या सहेजी दृश्यता बदलें।',
    retainedHeadless:
      'इस स्लॉट में पहले से बिना विंडो वाला ब्राउज़र चल रहा है। दूसरा स्लॉट चुनें या उस ब्राउज़र के बंद होने की प्रतीक्षा करें।',
    error:
      'कार्रवाई अपुष्ट है। ब्राउज़र स्थिति जाँचें; खोलने का अनुरोध दोहराया नहीं जाएगा।',
    'attention.waiting':
      '{slot} स्लॉट में मैन्युअल HeadHunter साइन-इन पूरा करें।',
    'attention.notification':
      'HeadHunter में मैन्युअल साइन-इन के लिए ब्राउज़र खुला है।',
  },
};
export const jobLoginLocale = (language) =>
  Object.fromEntries(
    Object.entries(entries[language] ?? entries.en).map(([key, value]) => [
      `jobLogin.${key}`,
      value,
    ])
  );
