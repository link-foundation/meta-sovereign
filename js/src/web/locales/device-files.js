const dictionaries = {
  en: {
    'backup.scheduleUnavailable':
      'Automatic backups require a connected server with archive storage.',
    'backup.localTitle': 'Save a local recovery dump',
    'backup.localHint':
      'Export records from this app installation. Secret records, server-only records, and separately saved files are excluded. Keep the dump private.',
    'backup.localTooLarge': 'This local dump exceeds the 64 MB file limit.',
    'backup.localRestoreAsk':
      'Restore “{file}” into this app installation? Newer local changes can remain in place.',
    'backup.localRestoreFailed':
      'The selected file could not be verified and saved here.',
    'backup.localRestoreNewer':
      'This dump uses a newer data schema. Update the app to restore it.',
    'backup.localRestoreValue':
      'This dump contains values the browser store cannot preserve. Restore it on a server.',
    'backup.restoredReload':
      'Restored {count, plural, one {# record} other {# records}}. Reload to see the updated data.',
    'backup.copyToDevice': 'Copy to this device',
    'backup.copyToDeviceAsk':
      'Copy records from “{file}” at {source} for offline use in this app installation?',
    'backup.copied':
      'Saved {count, plural, one {# record} other {# records}} on this device.',
    'backup.copiedReload':
      'Saved {count, plural, one {# record} other {# records}} on this device. Reload to see the updated data.',
    'backup.restoreDevice': 'Restore from device',
    'backup.restoreDeviceAsk':
      'Restore “{file}” on {destination}? Matching records there will be overwritten.',
    'backup.download': 'Download',
    'backup.download.started': 'Recovery dump download started.',
    'backup.download.saved': 'Recovery dump saved to this device.',
    'backup.download.canceled': 'Recovery dump download canceled.',
    'backup.download.failed': 'Could not download the recovery dump.',
    'backup.downloadTooLarge':
      'Download this large dump from the server’s archive folder.',
    'deviceFiles.select': 'Select {name}',
    'deviceFiles.selectPage': 'Select this page',
    'deviceFiles.clearSelection': 'Clear selection',
    'deviceFiles.exportSelected': 'Export selected files',
    'deviceFiles.copyToServer': 'Copy to server',
    'deviceFiles.confirmServerCopy':
      'Copy {count, plural, one {# selected file} other {# selected files}} to {destination}? This device keeps its copies.',
    'deviceFiles.copyingToServer': 'Copying files to the server…',
    'deviceFiles.serverCopyResult':
      'Available on the server: {saved}. Could not save: {failed}.',
    'deviceFiles.serverCopyUnknown':
      'Could not confirm the server copies. You can try again.',
    'deviceFiles.copyArchive': 'Copy archived attachments',
    'deviceFiles.confirmArchiveCopy':
      'Copy archived attachments from {source} to this device? Files up to {limit} can be saved here.',
    'deviceFiles.archiveCopying':
      'Copying archived attachments to this device…',
    'deviceFiles.archiveCopy.finished': 'Archive copy finished.',
    'deviceFiles.archiveCopy.interrupted':
      'Archive copy was interrupted. Try again to continue.',
    'deviceFiles.archiveCopy.canceled': 'Archive copy canceled.',
    'deviceFiles.archiveCopy.full':
      'Device storage is full. Free space to continue.',
    'deviceFiles.archiveCopyCounts':
      '{saved} saved · {present} already here · {skipped} too large · {failed} failed',
    'deviceFiles.archiveAutoStart': 'Copy automatically',
    'deviceFiles.archiveAutoStop': 'Turn off automatic copy',
    'deviceFiles.archiveAutoSource':
      'Automatic copies are enabled for {source}.',
    'deviceFiles.archiveAutoConfirm':
      'Copy eligible archived attachments from {source} when connected? Files up to {limit} can be saved here.',
    'deviceFiles.archiveAutoRefused':
      'Could not save your automatic copy preference.',
    'deviceFiles.archiveAutoExcluded': '{excluded} excluded by your choice',
    'deviceFiles.bundleSize':
      'The selection exceeds 64 MB. Select fewer files at a time.',
    'deviceFiles.title': 'Files on this device',
    'deviceFiles.manage': 'Manage saved files',
    'deviceFiles.hint': 'Open or remove copies you kept from imported chats.',
    'deviceFiles.empty': 'No saved files on this page.',
    'deviceFiles.readFailed': 'Could not read the saved file list.',
    'deviceFiles.download': 'Download',
    'deviceFiles.export': 'Export transfer file',
    'deviceFiles.import': 'Import transfer files',
    'deviceFiles.restored': 'Attachment saved on this device.',
    'deviceFiles.restoredMany': '{count} attachments saved on this device.',
    'deviceFiles.transferFailed':
      'Could not verify or store the attachment transfer.',
    'deviceFiles.transferFailedMany':
      'Could not verify or store {count} attachment transfers.',
    'deviceFiles.rejectedFiles': 'Files that could not be imported',
    'deviceFiles.remove': 'Remove device copy',
    'deviceFiles.removeAsk': 'Remove the copy of “{name}” from this device?',
    'deviceFiles.previous': 'Previous files',
    'deviceFiles.next': 'More files',
  },
  hi: {
    'backup.scheduleUnavailable':
      'अपने-आप बैकअप के लिए आर्काइव स्टोरेज वाले सर्वर से जुड़ें।',
    'backup.localTitle': 'स्थानीय पुनर्प्राप्ति डंप सेव करें',
    'backup.localHint':
      'इस ऐप इंस्टॉलेशन के रिकॉर्ड एक्सपोर्ट करें। गुप्त रिकॉर्ड, केवल सर्वर पर मौजूद रिकॉर्ड और अलग से सेव की गई फ़ाइलें शामिल नहीं हैं। डंप को निजी रखें।',
    'backup.localTooLarge': 'यह स्थानीय डंप 64 MB की फ़ाइल सीमा से बड़ा है।',
    'backup.localRestoreAsk':
      '“{file}” को इस ऐप इंस्टॉलेशन में रीस्टोर करें? नए स्थानीय बदलाव बने रह सकते हैं।',
    'backup.localRestoreFailed':
      'चुनी गई फ़ाइल की पुष्टि करके उसे यहाँ सेव नहीं किया जा सका।',
    'backup.localRestoreNewer':
      'इस डंप में डेटा स्कीमा का नया संस्करण है। रीस्टोर करने के लिए ऐप अपडेट करें।',
    'backup.localRestoreValue':
      'इस डंप के कुछ मान ब्राउज़र स्टोर में सुरक्षित नहीं रखे जा सकते। इसे सर्वर पर रीस्टोर करें।',
    'backup.restoredReload':
      '{count} रिकॉर्ड रीस्टोर हुए। अपडेट किया गया डेटा देखने के लिए फिर से लोड करें।',
    'backup.copyToDevice': 'इस डिवाइस पर कॉपी करें',
    'backup.copyToDeviceAsk':
      '{source} पर मौजूद “{file}” के रिकॉर्ड इस ऐप में ऑफलाइन इस्तेमाल के लिए कॉपी करें?',
    'backup.copied': '{count} रिकॉर्ड इस डिवाइस पर सेव हुए।',
    'backup.copiedReload':
      '{count} रिकॉर्ड इस डिवाइस पर सेव हुए। अपडेट किया गया डेटा देखने के लिए फिर से लोड करें।',
    'backup.restoreDevice': 'डिवाइस से रीस्टोर करें',
    'backup.restoreDeviceAsk':
      '“{file}” को {destination} पर रीस्टोर करें? वहाँ मेल खाने वाले रिकॉर्ड बदल दिए जाएँगे।',
    'backup.download': 'डाउनलोड करें',
    'backup.download.started': 'पुनर्प्राप्ति डंप का डाउनलोड शुरू हुआ।',
    'backup.download.saved': 'पुनर्प्राप्ति डंप इस डिवाइस पर सहेजा गया।',
    'backup.download.canceled': 'पुनर्प्राप्ति डंप का डाउनलोड रद्द हुआ।',
    'backup.download.failed': 'पुनर्प्राप्ति डंप डाउनलोड नहीं हो सका।',
    'backup.downloadTooLarge': 'यह बड़ा डंप सर्वर के संग्रह फ़ोल्डर से डाउनलोड करें।',
    'deviceFiles.select': '{name} चुनें',
    'deviceFiles.selectPage': 'इस पेज की फ़ाइलें चुनें',
    'deviceFiles.clearSelection': 'चयन हटाएँ',
    'deviceFiles.exportSelected': 'चुनी गई फ़ाइलें एक्सपोर्ट करें',
    'deviceFiles.copyToServer': 'सर्वर पर कॉपी करें',
    'deviceFiles.confirmServerCopy':
      '{count, plural, one {चुनी हुई # फ़ाइल} other {चुनी हुई # फ़ाइलें}} {destination} पर कॉपी करें? इस डिवाइस पर कॉपियाँ बनी रहेंगी।',
    'deviceFiles.copyingToServer': 'फ़ाइलें सर्वर पर कॉपी हो रही हैं…',
    'deviceFiles.serverCopyResult':
      'सर्वर पर उपलब्ध: {saved}। सेव नहीं हो सकीं: {failed}।',
    'deviceFiles.serverCopyUnknown':
      'सर्वर की कॉपियों की पुष्टि नहीं हो सकी। आप फिर कोशिश कर सकते हैं।',
    'deviceFiles.copyArchive': 'आर्काइव के अटैचमेंट कॉपी करें',
    'deviceFiles.confirmArchiveCopy':
      '{source} से आर्काइव के अटैचमेंट इस डिवाइस पर कॉपी करें? यहाँ {limit} तक की फ़ाइलें सेव की जा सकती हैं।',
    'deviceFiles.archiveCopying': 'आर्काइव के अटैचमेंट इस डिवाइस पर कॉपी हो रहे हैं…',
    'deviceFiles.archiveCopy.finished': 'आर्काइव की कॉपी पूरी हुई।',
    'deviceFiles.archiveCopy.interrupted':
      'आर्काइव की कॉपी बीच में रुक गई। जारी रखने के लिए फिर से कोशिश करें।',
    'deviceFiles.archiveCopy.canceled': 'आर्काइव की कॉपी रद्द हुई।',
    'deviceFiles.archiveCopy.full':
      'डिवाइस का स्टोरेज भर गया है। जारी रखने के लिए जगह खाली करें।',
    'deviceFiles.archiveCopyCounts':
      '{saved} सेव हुईं · {present} पहले से मौजूद · {skipped} बहुत बड़ी · {failed} विफल',
    'deviceFiles.archiveAutoStart': 'अपने आप कॉपी करें',
    'deviceFiles.archiveAutoStop': 'अपने आप कॉपी करना बंद करें',
    'deviceFiles.archiveAutoSource':
      '{source} के लिए अपने आप कॉपी की सुविधा चालू है।',
    'deviceFiles.archiveAutoConfirm':
      'कनेक्ट होने पर {source} से योग्य आर्काइव अटैचमेंट कॉपी करें? यहाँ {limit} तक की फ़ाइलें सेव की जा सकती हैं।',
    'deviceFiles.archiveAutoRefused': 'अपने आप कॉपी करने की सेटिंग सेव नहीं हो सकी।',
    'deviceFiles.archiveAutoExcluded': '{excluded} आपकी पसंद से छोड़ दी गईं',
    'deviceFiles.bundleSize':
      'चुनी गई फ़ाइलें 64 MB से ज़्यादा हैं। एक बार में कम फ़ाइलें चुनें।',
    'deviceFiles.title': 'इस डिवाइस पर फ़ाइलें',
    'deviceFiles.manage': 'सेव की गई फ़ाइलें प्रबंधित करें',
    'deviceFiles.hint': 'इंपोर्ट की गई चैट से रखी गई कॉपी खोलें या हटाएँ।',
    'deviceFiles.empty': 'इस पेज पर कोई सेव की गई फ़ाइल नहीं है।',
    'deviceFiles.readFailed': 'सेव की गई फ़ाइलों की सूची पढ़ी नहीं जा सकी।',
    'deviceFiles.download': 'डाउनलोड करें',
    'deviceFiles.export': 'ट्रांसफ़र फ़ाइल एक्सपोर्ट करें',
    'deviceFiles.import': 'ट्रांसफ़र फ़ाइलें इंपोर्ट करें',
    'deviceFiles.restored': 'अटैचमेंट इस डिवाइस पर सेव किया गया।',
    'deviceFiles.restoredMany': 'इस डिवाइस पर {count} अटैचमेंट सेव किए गए।',
    'deviceFiles.transferFailed':
      'अटैचमेंट ट्रांसफ़र की पुष्टि नहीं हो सकी या उसे सेव नहीं किया जा सका।',
    'deviceFiles.transferFailedMany':
      '{count} अटैचमेंट ट्रांसफ़र की पुष्टि नहीं हो सकी या उन्हें सेव नहीं किया जा सका।',
    'deviceFiles.rejectedFiles': 'इंपोर्ट नहीं हो सकी फ़ाइलें',
    'deviceFiles.remove': 'डिवाइस से कॉपी हटाएँ',
    'deviceFiles.removeAsk': 'इस डिवाइस से “{name}” की कॉपी हटाएँ?',
    'deviceFiles.previous': 'पिछली फ़ाइलें',
    'deviceFiles.next': 'और फ़ाइलें',
  },
  ru: {
    'backup.scheduleUnavailable':
      'Для автоматического резервного копирования подключите сервер с хранилищем архивов.',
    'backup.localTitle': 'Сохранить локальную копию для восстановления',
    'backup.localHint':
      'Экспортируются записи этой установки приложения. Секретные записи, записи только на сервере и отдельно сохранённые файлы в копию не входят. Храните копию в защищённом месте.',
    'backup.localTooLarge': 'Размер локальной копии превышает 64 МБ.',
    'backup.localRestoreAsk':
      'Восстановить «{file}» в этой установке приложения? Более новые локальные изменения могут сохраниться.',
    'backup.localRestoreFailed':
      'Не удалось проверить и сохранить здесь выбранную копию.',
    'backup.localRestoreNewer':
      'В копии используется более новая схема данных. Обновите приложение, чтобы восстановить данные.',
    'backup.localRestoreValue':
      'Хранилище браузера не поддерживает некоторые значения в этой копии. Восстановите её на сервере.',
    'backup.restoredReload':
      'Восстановлено записей: {count}. Перезагрузите страницу, чтобы увидеть обновлённые данные.',
    'backup.copyToDevice': 'Скопировать на это устройство',
    'backup.copyToDeviceAsk':
      'Скопировать записи из «{file}» на {source} для работы без сети в этой установке приложения?',
    'backup.copied': 'Сохранено записей на этом устройстве: {count}.',
    'backup.copiedReload':
      'Сохранено записей на этом устройстве: {count}. Перезагрузите страницу, чтобы увидеть обновлённые данные.',
    'backup.restoreDevice': 'Восстановить с устройства',
    'backup.restoreDeviceAsk':
      'Восстановить «{file}» на {destination}? Совпадающие записи будут перезаписаны.',
    'backup.download': 'Скачать',
    'backup.download.started': 'Скачивание копии для восстановления началось.',
    'backup.download.saved':
      'Копия для восстановления сохранена на этом устройстве.',
    'backup.download.canceled': 'Скачивание копии для восстановления отменено.',
    'backup.download.failed': 'Не удалось скачать копию для восстановления.',
    'backup.downloadTooLarge':
      'Скачайте эту большую копию из папки архивов сервера.',
    'deviceFiles.select': 'Выбрать {name}',
    'deviceFiles.selectPage': 'Выбрать файлы на странице',
    'deviceFiles.clearSelection': 'Снять выделение',
    'deviceFiles.exportSelected': 'Экспортировать выбранные файлы',
    'deviceFiles.copyToServer': 'Копировать на сервер',
    'deviceFiles.confirmServerCopy':
      'Копировать выбранные файлы ({count}) на {destination}? Копии на этом устройстве сохранятся.',
    'deviceFiles.copyingToServer': 'Копирование файлов на сервер…',
    'deviceFiles.serverCopyResult':
      'Доступно на сервере: {saved}. Не удалось сохранить: {failed}.',
    'deviceFiles.serverCopyUnknown':
      'Не удалось подтвердить копирование на сервер. Можно повторить попытку.',
    'deviceFiles.copyArchive': 'Копировать вложения из архива',
    'deviceFiles.confirmArchiveCopy':
      'Скопировать архивные вложения с {source} на это устройство? Здесь можно сохранить файлы размером до {limit}.',
    'deviceFiles.archiveCopying':
      'Копирование архивных вложений на это устройство…',
    'deviceFiles.archiveCopy.finished': 'Копирование архива завершено.',
    'deviceFiles.archiveCopy.interrupted':
      'Копирование архива прервано. Повторите попытку, чтобы продолжить.',
    'deviceFiles.archiveCopy.canceled': 'Копирование архива отменено.',
    'deviceFiles.archiveCopy.full':
      'Память устройства заполнена. Освободите место, чтобы продолжить.',
    'deviceFiles.archiveCopyCounts':
      'Сохранено {saved} · уже было {present} · слишком большие {skipped} · ошибок {failed}',
    'deviceFiles.archiveAutoStart': 'Копировать автоматически',
    'deviceFiles.archiveAutoStop': 'Отключить автокопирование',
    'deviceFiles.archiveAutoSource': 'Автокопирование включено для {source}.',
    'deviceFiles.archiveAutoConfirm':
      'Копировать подходящие архивные вложения с {source} при подключении? Здесь можно сохранить файлы размером до {limit}.',
    'deviceFiles.archiveAutoRefused':
      'Не удалось сохранить настройку автокопирования.',
    'deviceFiles.archiveAutoExcluded': 'Исключено по вашему выбору {excluded}',
    'deviceFiles.bundleSize':
      'Выбранные файлы превышают 64 МБ. Выберите меньше файлов за один раз.',
    'deviceFiles.title': 'Файлы на этом устройстве',
    'deviceFiles.manage': 'Управление сохранёнными файлами',
    'deviceFiles.hint':
      'Открывайте и удаляйте сохранённые копии из импортированных чатов.',
    'deviceFiles.empty': 'На этой странице нет сохранённых файлов.',
    'deviceFiles.readFailed': 'Не удалось прочитать список сохранённых файлов.',
    'deviceFiles.download': 'Скачать',
    'deviceFiles.export': 'Экспортировать файл переноса',
    'deviceFiles.import': 'Импортировать файлы переноса',
    'deviceFiles.restored': 'Вложение сохранено на этом устройстве.',
    'deviceFiles.restoredMany':
      'Вложения сохранены на этом устройстве ({count}).',
    'deviceFiles.transferFailed':
      'Не удалось проверить или сохранить файл переноса вложения.',
    'deviceFiles.transferFailedMany':
      'Не удалось проверить или сохранить файлы переноса вложений ({count}).',
    'deviceFiles.rejectedFiles': 'Файлы, которые не удалось импортировать',
    'deviceFiles.remove': 'Удалить копию с устройства',
    'deviceFiles.removeAsk': 'Удалить копию «{name}» с этого устройства?',
    'deviceFiles.previous': 'Предыдущие файлы',
    'deviceFiles.next': 'Следующие файлы',
  },
  zh: {
    'backup.scheduleUnavailable': '自动备份需要连接提供归档存储的服务器。',
    'backup.localTitle': '保存本地恢复转储',
    'backup.localHint':
      '导出此应用安装中的记录。其中不包含机密记录、仅存于服务器的记录或单独保存的文件。请妥善保管转储。',
    'backup.localTooLarge': '此本地转储超过 64 MB 的文件大小限制。',
    'backup.localRestoreAsk':
      '将“{file}”恢复到此应用安装中？较新的本地更改可能会保留。',
    'backup.localRestoreFailed': '无法验证所选文件并将其保存到此处。',
    'backup.localRestoreNewer':
      '此转储使用较新的数据架构。请更新应用后再恢复。',
    'backup.localRestoreValue':
      '浏览器存储无法保留此转储中的部分值。请在服务器上恢复。',
    'backup.restoredReload': '已恢复 {count} 条记录。重新加载后即可看到更新。',
    'backup.copyToDevice': '复制到此设备',
    'backup.copyToDeviceAsk':
      '要从 {source} 上的“{file}”复制记录，以便在此应用安装中离线使用吗？',
    'backup.copied': '已在此设备上保存 {count} 条记录。',
    'backup.copiedReload':
      '已在此设备上保存 {count} 条记录。重新加载后即可看到更新。',
    'backup.restoreDevice': '从设备恢复',
    'backup.restoreDeviceAsk':
      '要在 {destination} 上恢复“{file}”吗？服务器上匹配的记录将被覆盖。',
    'backup.download': '下载',
    'backup.download.started': '已开始下载恢复转储。',
    'backup.download.saved': '恢复转储已保存到此设备。',
    'backup.download.canceled': '已取消下载恢复转储。',
    'backup.download.failed': '无法下载恢复转储。',
    'backup.downloadTooLarge': '请从服务器的归档文件夹下载此大文件。',
    'deviceFiles.select': '选择{name}',
    'deviceFiles.selectPage': '选择本页文件',
    'deviceFiles.clearSelection': '清除选择',
    'deviceFiles.exportSelected': '导出所选文件',
    'deviceFiles.copyToServer': '复制到服务器',
    'deviceFiles.copyArchive': '复制归档附件',
    'deviceFiles.confirmArchiveCopy':
      '将 {source} 上的归档附件复制到此设备？此处可保存不超过 {limit} 的文件。',
    'deviceFiles.archiveCopying': '正在将归档附件复制到此设备…',
    'deviceFiles.archiveCopy.finished': '归档附件复制完成。',
    'deviceFiles.archiveCopy.interrupted': '归档附件复制中断。请重试以继续。',
    'deviceFiles.archiveCopy.canceled': '已取消复制归档附件。',
    'deviceFiles.archiveCopy.full': '设备存储空间已满。请释放空间后继续。',
    'deviceFiles.archiveCopyCounts':
      '已保存 {saved} · 已在此设备 {present} · 过大 {skipped} · 失败 {failed}',
    'deviceFiles.archiveAutoStart': '自动复制',
    'deviceFiles.archiveAutoStop': '关闭自动复制',
    'deviceFiles.archiveAutoSource': '已为 {source} 启用自动复制。',
    'deviceFiles.archiveAutoConfirm':
      '连接时自动从 {source} 复制符合条件的归档附件？此处可保存不超过 {limit} 的文件。',
    'deviceFiles.archiveAutoRefused': '无法保存自动复制设置。',
    'deviceFiles.archiveAutoExcluded': '按你的选择排除了 {excluded} 个文件',
    'deviceFiles.confirmServerCopy':
      '将选中的 {count} 个文件复制到 {destination}？本设备会保留副本。',
    'deviceFiles.copyingToServer': '正在将文件复制到服务器…',
    'deviceFiles.serverCopyResult':
      '服务器上可用：{saved} 个。未能保存：{failed} 个。',
    'deviceFiles.serverCopyUnknown': '无法确认服务器上的副本。你可以重试。',
    'deviceFiles.bundleSize': '所选文件超过 64 MB，请减少单次选择的文件数量。',
    'deviceFiles.title': '本设备上的文件',
    'deviceFiles.manage': '管理已保存的文件',
    'deviceFiles.hint': '打开或移除从导入聊天中保留的副本。',
    'deviceFiles.empty': '此页没有已保存的文件。',
    'deviceFiles.readFailed': '无法读取已保存的文件列表。',
    'deviceFiles.download': '下载',
    'deviceFiles.export': '导出传输文件',
    'deviceFiles.import': '导入传输文件',
    'deviceFiles.restored': '附件已保存在此设备上。',
    'deviceFiles.restoredMany': '已在此设备上保存 {count} 个附件。',
    'deviceFiles.transferFailed': '无法验证或保存附件传输文件。',
    'deviceFiles.transferFailedMany': '无法验证或保存 {count} 个附件传输文件。',
    'deviceFiles.rejectedFiles': '无法导入的文件',
    'deviceFiles.remove': '移除设备副本',
    'deviceFiles.removeAsk': '从本设备移除“{name}”的副本？',
    'deviceFiles.previous': '上一页文件',
    'deviceFiles.next': '更多文件',
  },
};

export const deviceFilesLocale = (locale) => dictionaries[locale];
