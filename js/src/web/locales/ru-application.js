export const ruApplication = {
  'application.originalSearchOpen':
    'Исходный поиск открыт в браузере HeadHunter.',
  'application.attention.waiting':
    'Чтобы продолжить, пройдите проверку HeadHunter в {slot}.',
  'application.attention.notification':
    'Для отклика на HeadHunter требуется ваша проверка.',
  'application.applyFromVacancyPage':
    'Открывать полную форму со страницы вакансии',
  'application.routeHint':
    'Если выключено, сначала вернуться к исходному поиску, затем открыть полную форму. Просмотр полной формы не нажимает «Откликнуться». При выключенном автовыборе языка резюме прямой вход в отклик использует кнопку сайта. Стоп, изменение страницы и черновик блокируют переход по маршруту.',
  'application.applicationSearchUrl':
    'Адрес поиска для возврата (необязательно; пустое поле использует исходный поиск или страницу поиска HH)',
  'application.routeVacancy':
    'Путь просмотра полной формы: вакансия → полная форма.',
  'application.routeSearch':
    'Путь просмотра полной формы: вакансия → исходный поиск → полная форма.',
  'application.vacancyPreviewSeconds':
    'Просмотр вакансии перед откликом (0–30 секунд)',
  'application.vacancyPreviewHint':
    'Перед открытием отклика прокрутить к полному описанию вакансии и показать его на это время. По умолчанию: 3 секунды. Ноль убирает паузу. Проверка заполненных ответов перед отправкой имеет отдельную задержку.',
  'application.vacancyPreviewPolicy':
    'Просмотр вакансии перед откликом: {seconds} секунд.',
  'application.compareResume': 'Сравнивать с резюме из поиска',
  'application.updateResumeAliases': 'Предлагать варианты написания технологий',
  'application.aliasReview': 'Проверить черновик «Обо мне»',
  'application.aliasNoAboutChange':
    'Эти варианты написания не меняют текст «Обо мне».',
  'application.aliasCloseFirst':
    'Закройте просмотр отклика или выберите отдельный, уже открытый слот браузера HeadHunter для резюме.',
  'application.aliasEditorSlot': 'Отдельный слот браузера для редактора резюме',
  'application.aliasOpenEditor': 'Открыть отдельный редактор резюме',
  'application.aliasPrepare': 'Подготовить раздел «Обо мне» на HeadHunter',
  'application.aliasesTitle':
    'Предлагаемые варианты написания технологий · {title}',
  'application.aliasesUnavailable':
    'Сохраните экспорт резюме из поиска, чтобы проверить варианты написания технологий.',
  'application.comparisonTitle': 'Сравнение технологий · {title}',
  'application.comparisonUnavailable':
    'Сохраните экспорт резюме из поиска, чтобы сравнить технологии.',
  'application.comparison.mentioned': 'Есть в сохранённом резюме',
  'application.comparison.requiredMissing': 'Нет в резюме, обязательные',
  'application.comparison.preferredMissing': 'Нет в резюме, желательные',
  'application.comparison.otherMissing': 'Нет в резюме, прочие',
  'application.comparisonNone': 'Нет',
  'application.vacancyInsights': 'Анализ вакансии',
  'application.vacancyInsightsOff':
    'Анализ вакансии отключён. Описание остаётся в памяти на время проверки.',
  'application.collectVacancies': 'Сохранять собранные описания вакансий',
  'application.collectionHint':
    'Если выключено, описания остаются в памяти текущего запуска и не попадают в журнал откликов. После перезапуска восстановить их нельзя. Ранее сохранённые описания сохраняются.',
  'application.collectionEnabled': 'Сбор вакансий: включён',
  'application.collectionMemory':
    'Сбор вакансий: выключен. Текущие описания остаются в памяти до остановки обработчика; перезапуск не восстановит их.',
  'application.collectionPreview':
    'Предпросмотр: запись описаний в кэш приостановлена.',
  'application.state.vacancy-unavailable':
    'HH сообщает, что эта вакансия недоступна вашей учётной записи. Закройте просмотр; очищайте сохранённый отказ только после изменения доступа.',
  'application.hold.vacancy-unavailable':
    'вакансия недоступна этой учётной записи',
  'application.salary.rates-stale':
    'Обновите датированный снимок курсов перед продолжением.',
  'application.directForm':
    'URL существующей формы отклика (необязательно; та же вакансия)',
  'application.salaryPolicy': 'Проверять оплату перед откликом',
  'application.salaryFloor':
    'Текущий минимум в RUB (пусто — целевая сумма на руки в RUB)',
  'application.salaryPolicyHint':
    'Используются общие цели выше. Максимум ниже половины цели исключается; меньшая оплата ждёт своего уровня. Неизвестная оплата допускается. При копировании из поиска используется подтверждённый уровень.',
  'application.salaryCurrentFloor': 'Текущий минимум: эквивалент {amount} RUB',
  'application.salary.eligible-pay': 'Оплата подходит',
  'application.salary.unknown-pay':
    'Оплата не указана или не распознана; отклик допускается',
  'application.salary.below-half-target':
    'Максимум ниже половины цели; отклик удержан',
  'application.salary.below-current-tier':
    'Оплата ниже текущего уровня; отклик отложен',
  'application.salary.missing-vacancy-context':
    'Перед откликом прочитайте полную вакансию',

  'application.answerProfile': 'Общий профиль ответов: {profile}',
  'application.answerTargets': 'Фиксированные зарплатные ожидания: {targets}',
  'application.answerContext':
    'Выберите общий профиль ответов и зарплатные ожидания для этого отклика или серии. Ожидания фиксируются на время проверки; каждый план читает актуальные сохранённые значения профиля. Проверьте составные ответы перед отправкой.',
  'application.chats.enable':
    'Проверять непрочитанные чаты параллельно откликам',
  'application.chats.hint':
    'Чаты открываются в отдельном слоте браузера. Если в нём ещё не выполнен вход, он может использовать активный сеанс HeadHunter из браузера откликов. Пока идут отклики, вручную выбирайте варианты бота и отправляйте подготовленные черновики. При остановке или завершении браузер чатов закроется.',
  'application.chats.chatsIntervalMinutes': 'Интервал проверки чатов в минутах',
  'application.chats.chatBrowserSlot': 'Отдельный слот браузера для чатов',
  'application.chats.status': 'Чаты: {phase} · слот {slot}',
  'application.chats.held': 'Проверьте в браузере чатов: {title}',
  'application.chats.phase.starting': 'Запуск',
  'application.chats.phase.running': 'Проверка непрочитанных чатов',
  'application.chats.phase.watching': 'Просмотр чатов, ожидающих вашего ответа',
  'application.chats.phase.draining': 'Остановка и ожидание завершения',
  'application.chats.phase.refused': 'Недоступно; прочитайте ошибку',
  'application.chats.phase.stopped': 'Остановлено',
  'application.chats.phase.interrupted': 'Прервано; нужен явный запуск',
  'application.chats.phase.preview': 'Предпросмотр; чаты не изменяются',
  'application.autoAnswerViewedVacancy':
    'Автоматически отвечать на опрос о просмотренной вакансии',
  'application.feedbackHint':
    'Во время этого отклика выбрать «Возможно, откликнусь позже» в опросе HH и закрыть его. Другой уже выбранный вами ответ сохраняется. В режиме просмотра нажатий нет.',
  'application.feedbackAutomatic':
    'Опрос о просмотренной вакансии: для этого отклика включён ответ «Возможно, откликнусь позже».',
  'application.feedbackManual':
    'Опрос о просмотренной вакансии: ответить вручную.',
  'application.feedbackPreview':
    'Опрос о просмотренной вакансии: в режиме просмотра нажатий нет.',
  'application.batch.settings':
    'Сохранённые подтверждения: {steps}. Интервал: {interval}. Максимум доставок: {maximum}.',
  'application.batch.title': 'Пакет откликов с интервалами',
  'application.batch.hint':
    'Запустите конечный список с настройками отклика выше. Если выбранное подтверждение не требуется, процесс может заполнить и отправить форму. При включении анкет он возвращается к очереди в памяти. Сохранённые исключения и неопределённые результаты защищены. После сохранённой суточной паузы процесс может обновить и восстановить форму, затем применить выбранные подтверждения. Чтение статуса и перезапуск не возобновляют пакет. Остановка завершает работу пакета и оставляет текущую форму открытой.',
  'application.batch.urls':
    'Ссылки на вакансии HH (по одной в строке; не более 1 000)',
  'application.batch.maximum':
    'Максимум подтверждённых откликов (0 = весь список)',
  'application.batch.duration': 'Срок работы в секундах (до 24 часов)',
  'application.batch.confirm':
    'Разрешаю продолжать и отправлять отклики по сохранённым настройкам подтверждения.',
  'application.batch.start': 'Запустить пакет',
  'application.batch.startSuggested': 'Найти рекомендации и запустить пакет',
  'application.batch.stopSuggested': 'Остановить поиск и пакет',
  'application.batch.suggestedSettings':
    'Для рекомендаций используются фильтры и ограничения поиска вакансий.',
  'application.batch.suggested.discovering':
    'Поиск рекомендованных вакансий по последнему резюме.',
  'application.batch.suggested.empty': 'Подходящие вакансии не найдены.',
  'application.batch.suggested.stopped': 'Поиск и запуск пакета остановлены.',
  'application.batch.suggested.failed':
    'Не удалось найти вакансии или запустить пакет.',
  'application.batch.suggested.batch': 'Пакет откликов запущен.',
  'application.batch.suggested.interrupted': 'Поиск или запуск пакета прерван.',
  'application.batch.suggestedSourceOne':
    'Резюме {resume} · {count} подходящая вакансия',
  'application.batch.suggestedSource':
    'Резюме {resume} · подходящих вакансий {count}',
  'application.batch.status': 'Прочитать статус пакета',
  'application.batch.stop': 'Остановить пакет; оставить форму',
  'application.batch.follow': 'Открыть проверку текущей вакансии',
  'application.batch.letters': 'Отдельные сопроводительные письма',
  'application.batch.closeDeliveryReview':
    'Закрыть проверку и продолжить пакет',
  'application.batch.progress':
    'Доставлено: {delivered}; исключено: {skipped}; в списке: {total}.',
  'application.batch.next': 'Следующее открытие: {at}.',
  'application.batch.salaryDeferred': 'Временно отложено по зарплате: {count}',
  'application.batch.phase.starting': 'Пакет запускается.',
  'application.batch.phase.pacing': 'Ожидание сохранённого интервала.',
  'application.batch.phase.chat-review':
    'Список вакансий обработан. Слот чатов продолжает проверять переписки.',
  'application.batch.phase.review': 'Текущая вакансия ожидает проверки.',
  'application.batch.phase.questionnaires-held':
    'Анкеты удерживаются в очереди памяти процесса.',
  'application.batch.phase.retry-wait':
    'Ожидание повторной проверки после сохранённой общей ошибки.',
  'application.batch.phase.daily-limit':
    'Ожидание сохранённой суточной паузы HH. Ожидание этого пакета может обновить и восстановить форму до следующего выбранного подтверждения.',
  'application.batch.phase.paused': 'Пакет приостановлен.',
  'application.batch.phase.completed': 'Пакет завершён.',
  'application.batch.phase.stopped': 'Пакет остановлен; текущая форма открыта.',
  'application.batch.phase.expired':
    'Срок работы пакета истёк; текущая форма открыта.',
  'application.batch.phase.refused':
    'Продолжение пакета отклонено. Проверьте текущую форму.',
  'application.batch.phase.interrupted':
    'Процесс прерван. Чтение статуса не перезапускает его.',
  'application.confirmationSettings': 'Шаги подтверждения',
  'application.confirmation.answers': 'Ответы',
  'application.confirmation.cover-letter': 'Сопроводительное письмо',
  'application.confirmation.send': 'Отправка анкеты',
  'application.confirmation.popup': 'Короткое окно',
  'application.confirmation.none': 'Без пауз подтверждения',
  'application.continue': 'Продолжить с сохранёнными настройками',
  'application.confirmStep': 'Подтвердить: {step}',
  'application.savedConfirmations': 'Сохранённые шаги подтверждения: {steps}.',
  'application.continueHint':
    'Продолжение заполняет пустые поля точными сохранёнными ответами и может отправить отклик, если выбранные шаги не ожидают подтверждения. Каждый выбранный шаг подтверждается отдельно. Недостающие ответы ждут вас. Пошаговый режим требует все шаги; предпросмотр ничего не меняет. Чтение и перезапуск не продолжают работу.',
  'application.continuation.answers':
    'Проверьте предложенные ответы и подтвердите заполнение.',
  'application.continuation.cover-letter':
    'Проверьте выбранное письмо и подтвердите прикрепление.',
  'application.continuation.send':
    'Проверьте анкету HH и подтвердите отправку.',
  'application.continuation.popup':
    'Проверьте короткое окно HH и подтвердите продолжение.',
  'application.continuation.missing-answers':
    'Заполните недостающие ответы в HH, прочитайте форму и продолжите. Отклик не отправлен.',
  'application.continuation.complete': 'HH подтвердил доставку.',

  'application.dailyRejection.recorded':
    'Для отправленного отклика сохранён отказ HH из-за дневного лимита. Ожидание с восстановлением проверит это свидетельство перед освобождением только этой неудачной попытки. Для отправки нужно отдельное подтверждение.',
  'application.dailyRejection.released':
    'После проверенного обновления резерв отклонённой попытки освобождён. Восстановление проверяется отдельно; отправка требует подтверждения.',
  'application.limitWaitRestore':
    'Дождаться срока, обновить и восстановить ответы',
  'application.limitWaitRestorePolicy':
    'После одного проверенного обновления восстановить ответы в совпадающих пустых полях. Отправка требует отдельного подтверждения.',
  'application.limitWait.restoring':
    'Восстанавливаются ответы в обновлённой форме…',
  'application.limitWaitStart': 'Дождаться срока и проверить обновлённую форму',
  'application.limitWaitStop': 'Прекратить ожидание, оставить форму',
  'application.limitWaitHint':
    'Ожидание сохраняет правки и освобождает рабочее пространство между проверками. В сохранённый срок обновляется только неизменённая форма с действующей ошибкой. Восстановление можно подтвердить сейчас или позже. Отправка требует своего подтверждения; неизвестный результат остаётся зарезервированным. Остановка оставляет форму открытой. Перезапуск не возобновляет ожидание.',
  'application.limitWait.waiting': 'Ожидается сохранённый срок.',
  'application.limitWait.refreshing':
    'Обновляется проверенная форма с ошибкой…',
  'application.limitWait.review':
    'Ожидание завершено. Проверьте форму; при необходимости отдельно восстановите ответы.',
  'application.limitWait.stopped':
    'Ожидание остановлено. Текущая форма остаётся открытой.',
  'application.limitWait.refused':
    'Безопасное продолжение ожидания невозможно. Прочитайте текущую форму перед повторной попыткой.',
  'application.limitDraftSaved':
    'Фактические ответы и письмо сохранены во время суточного ограничения. Восстановление требует подтверждения при выборе ожидания с восстановлением или после открытия формы. Восстановление не отправляет отклик.',
  'application.resumePreferenceSource.automatic': 'автоматический выбор языка',
  'application.autoSelectResumeLanguage':
    'Автоматически выбирать язык резюме перед откликом',
  'application.languagePolicyHint':
    'Сначала открывается полная форма без отправки. Язык резюме подтверждается проверенным экспортом. Явный выбор и последующие изменения в HH сохраняют приоритет, в том числе после перезапуска.',
  'application.languageAutomatic':
    'Автовыбор языка включён: сначала открывается форма проверки без отклика.',
  'application.languageManual':
    'Для этого сохранённого отклика автовыбор резюме выключен.',
  'application.standardLetters':
    'Использовать проверенные стандартные письма на английском и русском',
  'application.standardLetter.en':
    'Английское стандартное письмо (обязательно)',
  'application.standardLetter.ru': 'Русское стандартное письмо (обязательно)',
  'application.standardLettersHint':
    'Нужны оба варианта. Язык письма соответствует проверенному выбранному резюме. Исправление решения заменяет только неизменённый стандартный текст после подтверждения заполнения письма. Авторские правки и ответы сохраняются.',
  'application.resumePreference':
    'Сохранённый выбор резюме: {title} ({source}).',
  'application.resumePreferenceSource.manual': 'явный выбор',
  'application.resumePreferenceSource.context':
    'выбор по контексту работодателя',
  'application.resumePreferenceSource.native': 'изменено в форме HH',
  'application.form': 'Открыть полную форму для проверки',
  'application.resumeContext': 'Контекст указывает язык {language}: {reason}.',
  'application.resumeContextUnknown':
    'Текст работодателя не позволяет определить язык резюме. Выберите его явно после проверки.',
  'application.resumeContextChoose': 'Выбрать резюме по контексту работодателя',
  'application.resumeReason.dollar-pay': 'оплата в долларах',
  'application.resumeReason.questions': 'вопросы работодателя',
  'application.resumeReason.description': 'полное описание вакансии',
  'application.resumeReason.title': 'название вакансии',
  'application.resume': 'Резюме для отклика',
  'application.resumeHint':
    'Откройте нативный список и подтвердите резюме по хешу. Нужен соответствующий проверенный экспорт. Ответы, письмо и отправка остаются отдельными действиями.',
  'application.resumeUnavailable':
    'Нативный список неоднозначен или не поддерживается. Прочитайте страницу снова или выберите резюме в HH.',
  'application.resumeOpen': 'Открыть нативный список резюме',
  'application.resumeClose': 'Закрыть нативный список резюме',
  'application.resumeChoose': 'Выбрать {title} · {hash}',
  'application.resumeVerified':
    'Для выбора {hash} проверен экспорт на языке {language}.',
  'application.title': 'Проверка отклика в HH',
  'application.hint':
    'Проверьте полную вакансию и ответы. Вход в отклик может сразу отправить его. Продолжение следует сохранённым шагам подтверждения; доставка подтверждается только сигналом HH.',
  'application.settings': 'Настройки отклика',
  'application.coverLetter':
    'Проверенное сопроводительное письмо (до 24 000 знаков)',
  'application.autoSendExactAnswers':
    'Автоматически отправлять одобренные ответы при дословном совпадении вопроса',
  'application.autoReuseAnswers':
    'Автоматически решать, использовать ли прежние ответы рекрутеру',
  'application.autoExact':
    'После заполнения отправлять автоматически, только если все ответы точные и проверены',
  'application.delay': 'Пауза перед автоматической отправкой (0–30 000 мс)',
  'application.testMode':
    'Только просмотр: ответы и действия отклика не отправляются',
  'application.settingsHint':
    'Настройки фиксируются при открытии. Восстановление использует исходные настройки сервера. Письмо не сохраняется в этом браузере. Уже введённый текст сохраняется.',
  'application.slot': 'Слот браузера: {slot}',
  'application.automaticDelay':
    'Автоотправка точных ответов включена с паузой {delay} мс.',
  'application.refused':
    'Действие отклонено. Перед продолжением перечитайте страницу.',
  'application.read': 'Перечитать текущую страницу',
  'application.enterWithLanguage':
    'Открыть полную форму и проверить язык резюме',
  'application.enterFromSearch': 'Открыть отклик из исходного поиска',
  'application.enter': 'Войти в отклик (возможна немедленная отправка)',
  'application.prefill': 'Заполнить точные проверенные ответы и письмо',
  'application.prefillAutomatic':
    'Заполнить точные ответы и отправить после паузы',
  'application.submit': 'Отправить проверенный отклик',
  'application.close': 'Закрыть браузер отклика',
  'application.pause': 'Приостановить отклики в этом слоте браузера',
  'application.noQuestionnaires':
    'Отложить анкеты в этом процессе и слоте браузера',
  'application.sessionHint':
    'Пауза и режим анкет действуют между проверками в этом процессе и слоте. Режим отложения автоматически сохраняет текущие ответы и закрывает анкету только после успешного сохранения. Ошибка записи, пауза и предпросмотр оставляют форму открытой. Перед проверкой очереди включите анкеты здесь. Перезапуск сбрасывает режимы и очередь.',
  'application.unavailable':
    'Нужен подключённый сервер с поддержкой проверки откликов.',
  'application.choose': 'Соберите описание или выберите сохранённую вакансию.',
  'application.bound':
    'Проверка привязана к исходной вакансии и слоту браузера. Закройте или завершите её перед переходом к новому выбору.',
  'application.unknown':
    'Текущий статус неизвестен. Восстановите его перед действием. Восстановление только читает и не повторяет отправку.',
  'application.missing':
    'Сервер подтвердил отсутствие сохранённой проверки этой вакансии и запроса.',
  'application.failed':
    'Не удалось подтвердить действие или статус отклика. Восстановите статус перед продолжением.',
  'application.working': 'Работа с браузером отклика…',
  'application.confirm':
    'Я проверил полную вакансию и разрешаю указанное действие отклика',
  'application.start': 'Открыть проверку',
  'application.recover': 'Восстановить статус (только чтение)',
  'application.reopen': 'Открыть браузер сохранённой проверки',
  'application.release': 'Завершить проверку и перейти к выбранной вакансии',
  'application.stop': 'Остановить и завершить операцию отклика',
  'application.delivery.none': 'HH пока не подтвердил доставку отклика.',
  'application.delivery.unknown':
    'Доставка неизвестна. Зарезервированное действие могло достичь HH. Для повтора нужны свежие данные об отказе в родной форме и отдельное подтверждение просмотра.',
  'application.delivery.provider-confirmed': 'HH подтвердил доставку отклика.',
  'application.recruiterReply.provider-confirmed':
    'HeadHunter подтвердил автоматическую отправку ответа рекрутеру.',
  'application.recruiterReply.unknown':
    'Отправка автоматического ответа не подтверждена. Проверьте чат HeadHunter.',
  'application.recruiterSkip': 'Пропустить вопрос рекрутера',
  'application.recruiterDismissal.skipped':
    'Вопрос рекрутера пропущен. Переписка осталась на HeadHunter.',
  'application.recruiterDismissal.completed':
    'Панель завершённой переписки на HeadHunter закрыта.',
  'application.recruiterDismissal.quiet':
    'Панель переписки на HeadHunter закрылась после ожидания сообщений.',
  'application.recruiterDismissal.deferred':
    'Переписка закрыта для проверки позже в режиме «Без анкет».',
  'application.recruiterChat.open':
    'Проверьте чат с работодателем в браузере HeadHunter, затем закройте панель чата.',
  'application.recruiterChat.unverified':
    'Проверьте панель чата на сохранённой странице HeadHunter. Не удалось подтвердить, что чат относится к этой вакансии.',
  'application.letter.not-requested': 'Прикрепление письма ещё не запрошено.',
  'application.letter.verified': 'Письмо проверено в отклике HH.',
  'application.letter.not-attached': 'Письмо не прикреплено.',
  'application.attachment.search':
    'Проверьте, можно ли приложить отдельное письмо в исходной выдаче.',
  'application.attachment.check-search': 'Найти предложение приложить письмо',
  'application.attachment.offered':
    'HH предлагает отдельно прикрепить сопроводительное письмо.',
  'application.attachment.draft': 'Окно сопроводительного письма открыто.',
  'application.attachment.ready':
    'Письмо готово к отправке. Проверьте его в окне HH.',
  'application.attachment.owner-conflict':
    'В окне HH другое письмо. Ваш текст сохранён в окне.',
  'application.attachment.needs-review':
    'Проверьте отдельное сопроводительное письмо в HH.',
  'application.attachment.unknown':
    'HH ещё не подтвердил письмо. Прежде чем продолжить, проверьте его статус в HH.',
  'application.attachment.provider-confirmed':
    'HH подтвердил отправку отдельного сопроводительного письма.',
  'application.attachment.letter-prepare': 'Подготовить письмо',
  'application.attachment.letter-send': 'Отправить письмо',
  'application.letter.unavailable': 'Поле письма недоступно.',
  'application.letter.unverified': 'Содержимое письма не подтверждено.',
  'application.letter.owner-conflict':
    'Ваше существующее письмо сохранено; автоотправка заблокирована.',
  'application.backup': 'Сохранить текущие ответы HH',
  'application.restore': 'Восстановить проверенный черновик в пустые поля',
  'application.draft': 'Личный черновик анкеты',
  'application.draftSaved': 'Сохранён на этом сервере: {time}',
  'application.draftHint':
    'Перед восстановлением откройте те же вопросы и поле письма. Сначала проверьте эту личную копию. Существующие ответы сохраняются; восстановление не отправляет отклик и не обучает базу ответов. Сама сохранённая копия не является очередью повторных попыток.',
  'application.draft.checked': 'Отмечено',
  'application.draft.unchecked': 'Не отмечено',
  'application.restore.restoring':
    'Восстановление начато; прочитайте страницу HH, чтобы проверить текущие значения.',
  'application.restore.restored':
    'Значения черновика проверены в полях HH. Проверьте ответы перед отправкой.',
  'application.restore.refused':
    'Восстановление отклонено; существующие ответы сохранены. Прочитайте страницу снова.',
  'application.restore.partial':
    'Часть значений восстановлена. Прочитайте страницу HH перед продолжением.',
  'application.restore.uncertain':
    'Восстановление не подтверждено. Прочитайте страницу HH перед следующим действием.',
  'application.state.opening': 'Открытие проверки',
  'application.state.ready': 'Можно войти в отклик',
  'application.state.review': 'Проверьте ответы перед отправкой',
  'application.state.verification': 'Пройдите проверку в браузере HH',
  'application.state.daily-limit': 'Достигнут дневной лимит HH',
  'application.state.external': 'Внешний отклик требует ручной проверки',
  'application.state.resume-not-visible':
    'HH требует резюме, видимое всем работодателям. Измените видимость в HH перед повторной проверкой.',
  'application.state.delivered': 'Отклик доставлен',
  'application.state.wrong-page': 'Страница не соответствует вакансии',
  'application.state.unavailable': 'Элемент отклика недоступен',
  'application.state.interrupted':
    'Проверка прервана; отправки остаются зарезервированы',
  'application.state.sending': 'Действие отправлено; ожидается подтверждение',
  'application.state.review-delay': 'Пауза перед автоотправкой',
  'application.state.deferred': 'Анкета отложена в этой проверке',
  'application.state.paused': 'Проверка приостановлена',
  'application.state.test-preview':
    'Просмотр завершён; действие отклика не отправлено',
  'application.state.closed': 'Браузер отклика закрыт',
  'application.state.provider-error':
    'Ошибка отклика HH: требуется ручное действие',
  'application.hold':
    'Автоотправка и автоматическое откладывание анкет остановлены: {reason}. Закрытие сообщения не разрешает отправку. Перечитайте страницу перед отдельно подтверждённой отправкой; подтверждённая доставка снимает ограничение. Очередь после общей ошибки допускает новую проверку лишь через пять часов после сохранения ответов.',
  'application.hold.generic-error': 'общая ошибка провайдера',
  'application.hold.validation-error': 'ошибка проверки провайдера',
  'application.hold.verification': 'ручная проверка',
  'application.hold.daily-limit': 'лимит откликов провайдера',
  'application.hold.external': 'внешний отклик',
  'application.hold.resume-not-visible': 'предупреждение о видимости резюме',
  'application.defer': 'Сохранить ответы и отложить',
  'application.queueTitle': 'Отложенные отклики',
  'application.queueHint':
    'Перед закрытием сохраняются личная копия для восстановления и фактические вопросы и ответы. Допустимые ответы попадают в базу без одобрения. Очередь живёт только в текущем процессе; открытие требует новой проверки и не восстанавливает и не отправляет ответы. Сохранённые отдельно исключения действуют.',
  'application.queueRead': 'Обновить очередь',
  'application.queueLoading': 'Чтение очереди текущего процесса…',
  'application.queueUnknown':
    'Очередь прочитать не удалось. Вакансии не открывались.',
  'application.queueEmpty': 'В этом профиле браузера нет откликов в очереди.',
  'application.retry': 'Открыть для новой проверки',
  'application.retryWaiting':
    'Ответы сохранены. Повтор после общей ошибки доступен {at} (ожидание пять часов).',
  'application.retryReady':
    'Ожидание после общей ошибки завершено. Откройте для новой проверки; восстановление и отправка подтверждаются отдельно.',
  'application.supervised': 'Проверить один отклик по шагам',
  'application.supervisedHint':
    'Ответы, письмо и отправка подтверждаются отдельно. Автоотправка выключена. Вход всё ещё может отправить отклик сразу, если HH не предлагает форму проверки.',
  'application.answers': 'Заполнить только проверенные точные ответы',
  'application.letter': 'Прикрепить только проверенное письмо',
  'application.reenter':
    'Открыть проверенное окно (возможна немедленная отправка)',
  'application.reenterHint':
    'Перед повторным открытием браузера сохранена проверка неотправленного окна HH. Чтобы открыть его снова, нужно новое подтверждение; отклик может отправиться сразу. Это не восстанавливает ответы и не отправляет сохранённый черновик.',
  'application.limitWaiting': 'Отклики HH приостановлены до {at}.',
  'application.limitElapsed':
    'Сохранённая пауза откликов HH завершилась в {at}. Перед продолжением перечитайте текущую форму.',
  'application.limitScope':
    'Пауза действует во всех слотах откликов HH этого рабочего пространства. Форма с отказом остаётся открытой; чтение и чаты доступны. Удержание формы и неподтверждённый результат отправки по-прежнему требуют отдельной проверки.',
  'application.limitUnsaved':
    'Пауза удерживается в памяти. Сохранение не удалось: восстановление после перезапуска не подтверждено. Не закрывайте процесс и форму; перечитайте их для повторного сохранения.',
  'application.pacingEnabled': 'Соблюдать интервал между новыми откликами',
  'application.pacingInterval': 'Интервал в секундах (0: адаптивный)',
  'application.pacingHint':
    'Необязательный интервал начинается с двух минут и меняется в пределах 1–4 минут после наблюдаемой доставки HH или CAPTCHA. Положительное число задаёт фиксированные секунды, до 86400. Время проверки учитывается. Расписание общее для слотов и сохраняется при перезапуске. После срока перечитайте очередь; истечение само ничего не открывает и не отправляет.',
  'application.pacingWaiting':
    'Новые проверки вакансий ждут до {at}. Перечитайте очередь для обновления допуска.',
  'application.pacingReady':
    'Сохранённый интервал закончился в {at}. Новую проверку нужно начать явно.',
  'application.pacingStats':
    '{mode}: {seconds} секунд. Наблюдаемые доставки: {deliveries}; CAPTCHA: {challenges}.',
  'application.pacingMode.adaptive': 'Адаптивный',
  'application.pacingMode.fixed': 'Фиксированный',
  'application.pacingHold':
    'Успешная доставка не ускоряет адаптивный темп до {at}.',
  'application.pacingUnsaved':
    'Хранилище не подтвердило расписание. Не закрывайте этот процесс; новые проверки заблокированы до успешного сохранения.',
};
