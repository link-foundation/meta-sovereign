import { hiAssignment } from './hi-assignment.js';
export const hiForms = {
  ...hiAssignment,
  'forms.assignment.title': 'परीक्षण कार्य का रिपॉजिटरी',
  'forms.assignment.needs-repository':
    'उत्तर भरने या फ़ाइल जोड़ने से पहले कार्य का रिपॉजिटरी बनाएँ।',
  'forms.assignment.verified':
    'रिपॉजिटरी की मौजूदगी सत्यापित है। लिंक उपयोग करने के लिए वर्तमान पृष्ठ की योजना फिर बनाएँ।',
  'forms.assignment.handoff':
    'रिपॉजिटरी और इश्यू सत्यापित हैं। जमा करने से पहले कार्य पूरा करें और उसकी समीक्षा करें।',
  'forms.assignment.issue': 'कार्य का इश्यू #{number}',
  'forms.assignment.hint':
    'रिपॉजिटरी पहले से है तो उसका GitHub URL देकर जाँचें। लिंक इस फ़ॉर्म और कार्य के लिए निजी रूप से सहेजा जाता है।',
  'forms.assignment.scope':
    'यह जाँच केवल रिपॉजिटरी की मौजूदगी की पुष्टि करती है। कार्य और उसके समाधान की समीक्षा स्वयं करें। कार्य बदलने पर लिंक फिर सत्यापित करें।',
  'forms.assignment.repository': 'GitHub रिपॉजिटरी URL',
  'forms.assignment.link': 'रिपॉजिटरी लिंक जाँचें और सहेजें',
  'forms.assignment.checking': 'रिपॉजिटरी जाँची जा रही है…',
  'forms.assignment.error':
    'लिंक की पुष्टि नहीं हुई ({code})। आपका इनपुट सुरक्षित है; कार्य बदला हो तो योजना फिर बनाएँ।',
  'forms.plan.source.assignment': 'सत्यापित कार्य रिपॉजिटरी',
  'forms.plan.reason.assignment-required':
    'भरने से पहले कार्य का रिपॉजिटरी आवश्यक है।',
  'forms.automatic.action': 'खाली फ़ील्ड भरें',
  'forms.automatic.recover': 'भराई का परिणाम वापस पाएँ',
  'forms.automatic.hint':
    'समर्थित खाली फ़ील्ड में पूरे उत्तर भरें और कॉन्फ़िगर की गई सहेजी PDF जोड़ें। साइट बदलाव तुरंत सहेज या अपलोड कर सकती है। मौजूदा उत्तर सुरक्षित रहते हैं। हर उत्तर जाँचें; Next और सबमिट स्वयं करें।',
  'forms.automatic.error':
    'परिणाम की पुष्टि नहीं हुई ({code})। ब्राउज़र जाँचें या मूल सेटिंग वाले उसी अनुरोध का परिणाम वापस पाएँ।',
  'forms.automatic.title': 'स्वचालित भराई का परिणाम',
  'forms.attention.waiting': 'आगे बढ़ने के लिए {slot} में सत्यापन पूरा करें।',
  'forms.attention.notification':
    'एक फ़ॉर्म आपके सत्यापन पूरा करने की प्रतीक्षा कर रहा है।',
  'forms.attention.assignmentWaiting':
    'फ़ॉर्म में {slot} का परीक्षण कार्य देखें।',
  'forms.attention.assignmentNotification':
    'एक फ़ॉर्म आपके परीक्षण कार्य की समीक्षा करने की प्रतीक्षा कर रहा है।',
  'forms.attention.show': 'ब्राउज़र दिखाएँ',
  'forms.attention.later': 'बाद में याद दिलाएँ',
  'forms.attention.focusUnavailable':
    'इस फ़ॉर्म की ब्राउज़र विंडो सामने नहीं लाई जा सकती।',
  'forms.attention.focusFailed':
    'समीक्षा की ब्राउज़र विंडो सामने नहीं लाई जा सकी।',
  'forms.automatic.unresolved': '{count} प्रश्नों को अभी जाँच या उत्तर चाहिए।',
  'forms.automatic.next':
    'उत्तर जाँचें, Next स्वयं खोलें और नया पृष्ठ भरें। तैयार फ़ॉर्म स्वयं सबमिट करें।',
  'forms.automatic.review':
    'उत्तर जाँचें और खुले प्रश्न पूरे करें। फ़ॉर्म स्वयं सबमिट करें।',
  'forms.reason.owner-verification':
    'मैन्युअल सत्यापन दिखाई दे रहा है। इसे समीक्षा ब्राउज़र में पूरा करें; इसकी सामग्री उत्तरों से बाहर है।',
  'forms.reason.captcha-frame':
    'CAPTCHA फ़्रेम को उत्तर निरीक्षण से बाहर रखा गया है।',
  'forms.automatic.state.waiting-owner':
    'समीक्षा ब्राउज़र में आपके सत्यापन पूरा करने की प्रतीक्षा है।',
  'forms.automatic.state.prefilling':
    'सत्यापन पूरा हुआ। भरने से पहले फ़ॉर्म की जाँच हो रही है।',
  'forms.automatic.wait':
    '{time} से पहले CAPTCHA स्वयं हल करें। दिखाई देने वाली समीक्षा विंडो खोलने के लिए फ़ोकस या रद्द करने के लिए बंद करें चुनें। CAPTCHA सामग्री से उत्तर नहीं सीखे जाते।',
  'forms.automatic.state.prefilled':
    'समर्थित खाली फ़ील्ड भरकर सत्यापित किए गए। वर्तमान फ़ॉर्म जाँचें।',
  'forms.automatic.state.partial':
    'कुछ फ़ील्ड खुले हैं या उनकी पुष्टि नहीं हुई। वर्तमान फ़ॉर्म जाँचें।',
  'forms.automatic.state.uncertain':
    'किए गए बदलाव का परिणाम अनिश्चित है। नए अनुरोध से पहले फ़ॉर्म जाँचें।',
  'forms.automatic.state.refused':
    'भराई क्रम अस्वीकृत हुआ। पुष्ट बदलाव जाँचें और वर्तमान पृष्ठ फिर पढ़ें।',
  'forms.journal.action.prefill': 'खाली फ़ील्ड भरना',
  'forms.capacity.label': 'यहाँ नियंत्रित समीक्षा ब्राउज़रों की अधिकतम संख्या',
  'forms.capacity.hint':
    'इस स्टोर में सहेजा जाता है। प्रति नियंत्रक डिफ़ॉल्ट चार है; सर्वर के संसाधनों के अनुसार सीमा चुनें। अलग निरीक्षक अलग सूची में हैं। सीमा बढ़ाने से ब्राउज़र नहीं खुलते।',
  'forms.capacity.save': 'ब्राउज़र सीमा सहेजें',
  'forms.review.error.form-capacity-invalid':
    'ब्राउज़र सीमा के लिए धनात्मक पूर्णांक दें।',
  'forms.review.error.form-capacity-changed':
    'ब्राउज़र सीमा बदल गई है। फिर सहेजने से पहले सत्र रीफ़्रेश करें।',
  'forms.review.error.form-capacity-in-use':
    'सीमा को वर्तमान में खुले ब्राउज़रों की संख्या से कम करने से पहले ब्राउज़र बंद करें।',
  'forms.review.error.form-capacity-unavailable':
    'इस स्टोर में ब्राउज़र सीमा सहेजी नहीं जा सकी।',

  'forms.resume.title': 'सहेजा गया PDF बायोडाटा',
  'forms.resume.hint':
    'दोबारा उपयोग के लिए अपने निजी संग्रह में एक PDF सहेजें। हर फ़ॉर्म में उसे स्पष्ट रूप से संलग्न करना होगा; सहेजने से वह फ़ॉर्म पर अपलोड नहीं होता।',
  'forms.resume.loading': 'सहेजा गया PDF लोड हो रहा है…',
  'forms.resume.saved': '{name} · {size} बाइट',
  'forms.resume.empty': 'कोई PDF सहेजा नहीं गया है।',
  'forms.resume.save': 'चुना गया PDF सहेजें',
  'forms.resume.delete': 'सहेजा गया PDF हटाएँ',
  'forms.resume.reload': 'सहेजे गए PDF की जानकारी फिर लोड करें',
  'forms.resume.changed':
    'सहेजा गया PDF बदल गया है। जानकारी फिर लोड करें और नई योजना की समीक्षा करें।',
  'forms.resume.error':
    'सहेजा गया PDF अपडेट नहीं हो सका ({code})। दोबारा प्रयास से पहले जानकारी फिर लोड करें।',
  'forms.resume.attach': 'सहेजा गया PDF संलग्न करें: {name} · {size} बाइट',
  'forms.resume.unknown': 'सहेजे गए PDF की स्थिति उपलब्ध नहीं है।',

  'forms.learning.observed':
    'विचार किए गए वास्तविक उत्तर (छोड़े गए उत्तरों सहित)',
  'forms.learning.enable': 'योजनाबद्ध पृष्ठों के उत्तर सीखें',
  'forms.learning.scope':
    'हर पृष्ठ की योजना बनाने के बाद, सबमिशन पूरा होते दिखने पर या उपयोगकर्ता का संपादन एक मिनट तक अपरिवर्तित रहने पर पुनः उपयोग योग्य उत्तरों को बिना अनुमोदन वाले सुझावों के रूप में सहेजें। अपरिवर्तित पूर्वभरे उत्तर सबमिशन से पहले नहीं सीखे जाते। कैप्चर बंद करने से सीखना भी बंद होता है।',
  'forms.learning.waiting-plan':
    'सीखना तैयार है। देखे जाने वाले प्रश्न चुनने के लिए इस पृष्ठ की योजना बनाएँ।',
  'forms.learning.watching':
    'सीखना चालू · {tracked} उत्तर · {saved} सुझाव सहेजे · {skipped} छोड़े · {omitted} छूटे · {failed} विफलताएँ।',
  'forms.learning.disabled': 'उत्तर सीखना बंद है।',
  'forms.learning.incomplete':
    'कैप्चर अधूरा होने के कारण सीखना रुका है। वर्तमान पृष्ठ की योजना फिर बनाएँ; पहले के बिना कैप्चर वाले उत्तर नहीं सीखे जा सकते।',
  'forms.learning.failed':
    'लगातार विफलताओं के बाद सीखना रुका है। सहेजे उत्तर जाँचें और फिर योजना बनाएँ।',
  'forms.learning.stopped': 'उत्तर सीखना रुक गया।',
  'forms.learning.result':
    '{kind}: {saved} बिना अनुमोदन वाले सुझाव सहेजे · {skipped} छोड़े।',
  'forms.learning.kind.observed-submission': 'सबमिशन पूरा होते देखा गया',
  'forms.learning.kind.stable-owner-edit':
    'उपयोगकर्ता का संपादन एक मिनट स्थिर रहा',
  'forms.journal.action.learn': 'उत्तर सीखना',

  'forms.monitor.capture': 'पृष्ठ अपने आप कैप्चर करें',
  'forms.monitor.scope':
    'संपादन या अगले पृष्ठ खोलते समय दिख रहे प्रश्न और वर्तमान मान कैप्चर करें। इससे सबमिशन की पुष्टि या उत्तरों को सीखना नहीं होता।',
  'forms.monitor.active':
    '{captured} अपने आप कैप्चर · {omitted} छूटे · {failed} विफलताएँ।',
  'forms.monitor.disabled':
    'अपने आप कैप्चर करना बंद है। स्नैपशॉट रखने के लिए हर पृष्ठ पढ़ें।',
  'forms.monitor.unavailable':
    'अपने आप कैप्चर करना उपलब्ध नहीं है। स्नैपशॉट रखने के लिए हर पृष्ठ पढ़ें।',
  'forms.monitor.stopped': 'अपने आप कैप्चर करना रुक गया है।',
  'forms.navigation.next':
    'अगला पृष्ठ खोलने का नियंत्रण दिख रहा है। फ़ॉर्म ब्राउज़र में अगला पृष्ठ खोलें, फिर उसके प्रश्न पढ़ें और उत्तरों की योजना बनाएँ।',
  'forms.reason.other-documents-not-sampled':
    'इस अपने आप बने स्नैपशॉट में एक दस्तावेज़ है; दूसरे फ़्रेम उसी क्षण नहीं पढ़े गए थे।',
  'forms.journal.action.observe': 'अपने आप कैप्चर',
  'forms.journal.previous':
    'इस कार्रवाई के बाद पृष्ठ पढ़ा नहीं जा सका। यह चेकपॉइंट अंतिम समीक्षा किया गया स्नैपशॉट दिखाता है; वर्तमान मान की पुष्टि नहीं हुई है।',
  'forms.downloadMarkdown': 'Markdown डाउनलोड करें',
  'forms.reportSaved': 'Markdown रिपोर्ट सहेजी गई: {path}',
  'forms.reportFailed':
    'Markdown रिपोर्ट सहेजी नहीं जा सकी। रिपोर्ट रखने के लिए एक प्रति डाउनलोड करें।',
  'forms.review.history': 'कैप्चर किए पृष्ठ',
  'forms.journal.title': 'फ़ॉर्म के कैप्चर किए पृष्ठ',
  'forms.journal.scope':
    'ये खुले सत्र में स्पष्ट रूप से पढ़ने, योजना बनाने, सत्यापित कार्रवाइयों और चालू अपने आप कैप्चर से हैं। कैप्चर के बीच के पृष्ठ या संपादन छूट सकते हैं। सीमित जर्नल सत्र बंद होने तक रहता है; निर्यात की गई रिपोर्ट सहेजी रहती हैं। कैप्चर सबमिशन या सीखने की पुष्टि नहीं करते।',
  'forms.journal.count':
    '{count} स्नैपशॉट रखे गए · सीमा के कारण {omitted} छूटे',
  'forms.journal.entry': '{action} · {fields} फ़ील्ड · {time}',
  'forms.journal.inspect': 'स्नैपशॉट देखें',
  'forms.journal.action.read': 'पढ़ना',
  'forms.journal.action.plan': 'योजना',
  'forms.journal.action.apply': 'भरना',
  'forms.journal.action.attach': 'PDF जोड़ना',
  'forms.journal.action.disclose': 'विकल्प देखना',
  'forms.fill.unavailable':
    'इस फ़ील्ड की समीक्षा फ़ॉर्म ब्राउज़र में करें; यहाँ बदलाव उपलब्ध नहीं है।',
  'forms.fill.radioChanges': 'यह विकल्प इनका चयन भी हटाता है: {fields}।',
  'forms.fill.radioReceipt': '{field} → चयनित नहीं: {status}',
  'forms.fill.existing':
    'मौजूदा उत्तर बदलेगा। चुने हुए बदलावों की समीक्षा करें, फिर बदलने की अनुमति दें या फ़ील्ड का चयन हटाएँ।',
  'nav.forms': 'फ़ॉर्म',
  'forms.title': 'फ़ॉर्म का निरीक्षण',
  'forms.hint':
    'अलग ब्राउज़र स्लॉट में दिख रहे प्रश्न और मौजूदा मान पढ़ें। निरीक्षण उत्तरों को यथावत रखता है और पूरा होने पर ब्राउज़र बंद करता है।',
  'forms.loading': 'ब्राउज़र की उपलब्धता जाँची जा रही है…',
  'forms.unavailable':
    'फ़ॉर्म पढ़ने के लिए ब्राउज़र स्वचालन वाले सर्वर से जुड़ें।',
  'forms.retry': 'फिर जाँचें',
  'forms.url': 'फ़ॉर्म का URL',
  'forms.slot': 'ब्राउज़र स्लॉट',
  'forms.slotHint':
    'नाम वाले स्लॉट की अपनी साइन-इन प्रोफ़ाइल होती है। ब्राउज़र की दृश्यता फ़ॉर्म और स्लॉट की सेटिंग के अनुसार होती है।',
  'forms.read': 'मौजूदा पृष्ठ पढ़ें',
  'forms.reading': 'पढ़ा जा रहा है…',
  'forms.report': 'निरीक्षण रिपोर्ट',
  'forms.count': '{frames} दस्तावेज़ों में {fields} फ़ील्ड पढ़े गए।',
  'forms.scope':
    'इस स्नैपशॉट में मौजूदा पृष्ठों के दिखाई देने वाले फ़ील्ड हैं। अगले पृष्ठों और बंद नियंत्रणों में और प्रश्न हो सकते हैं। पंक्ति ID केवल इस स्नैपशॉट के लिए हैं।',
  'forms.partial': 'कुछ सामग्री पढ़ी नहीं जा सकी:',
  'forms.download': 'रिपोर्ट डाउनलोड करें',
  'forms.empty':
    'कोई दिखाई देने वाला फ़ील्ड नहीं मिला। ब्राउज़र में पृष्ठ, साइन-इन और CAPTCHA की ज़रूरत जाँचें।',
  'forms.unlabelled': 'बिना लेबल का फ़ील्ड',
  'forms.group': 'प्रश्न समूह: {label}',
  'forms.source': 'लेबल: {source} · {type} · {frame}',
  'forms.required': 'आवश्यक',
  'forms.disabled': 'अक्षम',
  'forms.readOnly': 'केवल पढ़ने के लिए',
  'forms.value': 'मौजूदा मान: {value}',
  'forms.mixed': 'मिश्रित चयन',
  'forms.checked': 'चुना गया',
  'forms.unchecked': 'नहीं चुना गया',
  'forms.omitted': '{type} फ़ील्ड की सामग्री नहीं पढ़ी गई।',
  'forms.label.aria-labelledby': 'संदर्भित सुलभ पाठ',
  'forms.label.aria-label': 'सुलभ लेबल',
  'forms.label.label': 'फ़ॉर्म लेबल',
  'forms.label.placeholder': 'प्लेसहोल्डर',
  'forms.label.title': 'शीर्षक',
  'forms.label.legend': 'समूह शीर्षक',
  'forms.label.heading': 'पहले का शीर्षक',
  'forms.label.unlabelled': 'लेबल नहीं मिला',
  'forms.reason.unlabelled-controls':
    'कुछ नियंत्रणों का पठनीय प्रश्न लेबल नहीं मिला।',
  'forms.reason.text-limit': 'कुछ लेबल या विवरण पाठ सीमा से अधिक थे।',
  'forms.reason.value-limit': 'कुछ मौजूदा मान पाठ सीमा से अधिक थे।',
  'forms.reason.control-scan-limit': 'नियंत्रण खोज की सीमा पूरी हो गई।',
  'forms.reason.field-limit': 'फ़ील्ड की सीमा पूरी हो गई।',
  'forms.reason.option-limit': 'कुछ विकल्प सीमा से अधिक थे।',
  'forms.reason.unexpanded-options':
    'विशेष विकल्प नियंत्रण बंद था; उसे खोला नहीं गया।',
  'forms.reason.shadow-scan-limit':
    'विशेष तत्वों के निरीक्षण की सीमा पूरी हो गई।',
  'forms.reason.custom-elements':
    'विशेष या शैडो DOM तत्वों में अनपढ़े नियंत्रण हो सकते हैं।',
  'forms.reason.frame-limit': 'फ़्रेम की सीमा पूरी हो गई।',
  'forms.reason.parent-frame-unavailable': 'मूल फ़्रेम उपलब्ध नहीं था।',
  'forms.reason.hidden-frame': 'छिपा फ़्रेम नहीं पढ़ा गया।',
  'forms.reason.frame-unavailable': 'एक फ़्रेम पढ़ा नहीं जा सका।',
  'forms.error.form-url':
    'बिना अंतर्निहित लॉगिन विवरण के HTTP या HTTPS URL दर्ज करें।',
  'forms.error.form-busy':
    'दूसरा निरीक्षण चल रहा है। पूरा होने पर फिर प्रयास करें।',
  'forms.error.form-changed':
    'निरीक्षण के दौरान फ़ॉर्म का पृष्ठ बदल गया। मौजूदा पृष्ठ फिर पढ़ें।',
  'forms.error.form-timeout':
    'निरीक्षण की समय सीमा पूरी हुई। पृष्ठ जाँचकर फिर प्रयास करें।',
  'forms.error.form-stopped':
    'स्नैपशॉट पूरा होने से पहले निरीक्षण रुक गया। उपलब्ध सर्वर पर फिर प्रयास करें।',
  'forms.error.browser-unavailable':
    'इस सर्वर पर ब्राउज़र स्वचालन उपलब्ध नहीं है। उसका सेटअप जाँचें।',
  'forms.error.bad-browser-policy':
    'स्लॉट नाम में छोटे लैटिन अक्षर, अंक, हाइफ़न या अंडरस्कोर रखें।',
  'forms.error.server-required':
    'फ़ॉर्म पढ़ने के लिए ब्राउज़र स्वचालन वाले सर्वर से जुड़ें।',
  'forms.error.form-read-failed':
    'फ़ॉर्म पढ़ा नहीं जा सका। URL और पिछली रिपोर्ट सुरक्षित हैं; पृष्ठ जाँचकर फिर प्रयास करें।',
  'forms.plan.title': 'उत्तर के प्रस्ताव',
  'forms.plan.hint':
    'सहेजे गए उत्तरों और वैकल्पिक मालिक प्रोफ़ाइल से हर फ़ील्ड के लिए प्रस्ताव तैयार करें।',
  'forms.plan.reloadProfiles': 'प्रोफ़ाइल फिर लोड करें',
  'forms.plan.profile': 'मालिक की प्रोफ़ाइल',
  'forms.plan.savedOnly': 'केवल सहेजे गए उत्तर',
  'forms.plan.profilesLoading': 'प्रोफ़ाइल लोड हो रही हैं…',
  'forms.plan.profilesFailed':
    'प्रोफ़ाइल लोड नहीं हुईं। सहेजे गए उत्तर उपलब्ध हैं।',
  'forms.plan.approximate':
    'समीक्षा के लिए मिलते-जुलते सहेजे गए प्रश्न शामिल करें',
  'forms.plan.action': 'उत्तर की योजना बनाएँ',
  'forms.plan.planning': 'योजना बन रही है…',
  'forms.plan.proposal': 'प्रस्ताव: {value}',
  'forms.plan.unresolved': 'उत्तर आवश्यक है',
  'forms.plan.source': 'उत्तर का स्रोत: {source}',
  'forms.plan.similarity': 'प्रश्न की समानता: {percent}%',
  'forms.plan.missing': 'प्रोफ़ाइल में अनुपलब्ध मान: {keys}',
  'forms.plan.keys': 'इस्तेमाल किए गए प्रोफ़ाइल मान: {keys}',
  'forms.plan.rule': 'सहेजा गया प्रश्न: {question}',
  'forms.plan.evidence': 'प्रमाण: {source}',
  'forms.plan.count':
    '{proposed} प्रस्ताव · {unresolved} अनसुलझे · {preserved} मौजूदा मान सुरक्षित',
  'forms.plan.review':
    'हर प्रस्ताव की समीक्षा करें। योजना से फ़ॉर्म नहीं बदलता, उत्तर भेजे या सीखे नहीं जाते।',
  'forms.plan.profileSource': 'प्रोफ़ाइल: {name} · संस्करण {revision}',
  'forms.plan.modelUnavailable':
    'इस योजनाकार में मॉडल के सुझाव उपलब्ध नहीं हैं।',
  'forms.plan.source.profile': 'मालिक की प्रोफ़ाइल',
  'forms.plan.source.exact': 'बिल्कुल समान सहेजा गया प्रश्न',
  'forms.plan.source.template': 'सहेजे गए प्रश्न का टेम्पलेट',
  'forms.plan.source.approximate': 'मिलता-जुलता सहेजा गया प्रश्न',
  'forms.plan.source.salary': 'वेतन की सेटिंग',
  'forms.plan.source.assembled': 'संयुक्त सहेजे गए उत्तर',
  'forms.plan.source.unresolved': 'कोई उपयोग योग्य उत्तर नहीं',
  'forms.plan.reason.protected-field':
    'यह फ़ील्ड सुरक्षित है या मिश्रित स्थिति में है; बदलाव का प्रस्ताव नहीं है।',
  'forms.plan.reason.missing-label':
    'उत्तर का प्रस्ताव देने से पहले स्पष्ट प्रश्न लेबल चाहिए।',
  'forms.plan.reason.missing-profile': 'ज़रूरी प्रोफ़ाइल मान उपलब्ध नहीं हैं।',
  'forms.plan.reason.choice-mismatch':
    'उत्तर से ठीक एक उपलब्ध विकल्प नहीं मिलता।',
  'forms.plan.reason.field-format':
    'इस फ़ील्ड के प्रारूप या विकल्पों के लिए उत्तर की समीक्षा चाहिए।',
  'forms.plan.reason.no-answer': 'कोई उपयोग योग्य सहेजा गया उत्तर नहीं मिला।',
  'forms.plan.reason.vacancy-pay-unavailable':
    'लिंक की गई नौकरी का वेतन सत्यापित नहीं हो सका। फ़ॉर्म में अपना उत्तर भरें या फिर से योजना बनाएँ।',
  'forms.plan.reason.current-value':
    'मौजूदा मान सुरक्षित है। उसे प्रस्ताव से मिलाएँ।',
  'forms.plan.reason.review': 'बदलाव करने से पहले इस प्रस्ताव की समीक्षा करें।',
  'forms.plan.reason.planning-limit':
    'मिलान की सीमा पूरी हुई। यह फ़ील्ड अनसुलझा है।',
  'forms.plan.error.form-report':
    'मान्य निरीक्षण रिपोर्ट के लिए मौजूदा फ़ॉर्म फिर पढ़ें।',
  'forms.plan.error.answer-profile-missing':
    'चुनी गई प्रोफ़ाइल नहीं मिली। सूची फिर लोड करके दूसरी चुनें।',
  'forms.plan.error.form-stopped':
    'योजना रुक गई। उपलब्ध सर्वर पर फिर प्रयास करें।',
  'forms.plan.error.server-required':
    'इन उत्तरों की योजना के लिए सर्वर से जुड़ें।',
  'forms.plan.error.form-plan-failed':
    'उत्तर की योजना नहीं बनी। निरीक्षण, विकल्प और पिछली योजना सुरक्षित हैं; तैयार होने पर फिर प्रयास करें।',
  'forms.review.title': 'समीक्षा ब्राउज़र',
  'forms.review.hint':
    'समीक्षा के लिए सर्वर पर ब्राउज़र खुला रखें। उसी ब्राउज़र में साइन-इन, CAPTCHA और अगले पृष्ठ खोलें, फिर वर्तमान पृष्ठ पढ़ें। 24 घंटे गतिविधि न होने या सर्वर बंद होने पर सत्र बंद हो जाते हैं। ये नियंत्रण उत्तर नहीं बदलते और कभी सबमिट नहीं करते।',
  'forms.review.open': 'समीक्षा के लिए खोलें',
  'forms.review.opening': 'खोल रहे हैं…',
  'forms.review.refresh': 'सत्र ताज़ा करें',
  'forms.review.loading': 'समीक्षा सत्र लोड हो रहे हैं…',
  'forms.review.count': '{limit} में से {count} समीक्षा सत्र खुले हैं',
  'forms.review.read': 'वर्तमान पृष्ठ पढ़ें',
  'forms.review.focus': 'ब्राउज़र दिखाएँ',
  'forms.review.close': 'ब्राउज़र बंद करें',
  'forms.review.headless':
    'ब्राउज़र बिना दिखाई देने वाली विंडो के चल रहा है। नया सत्र खोलने से पहले फ़ॉर्म की दृश्यता सेटिंग बदलें।',
  'forms.review.headed': 'सर्वर पर दिखाई देने वाला ब्राउज़र',
  'forms.review.visibilityPending': 'ब्राउज़र की दृश्यता जाँच रहे हैं…',
  'forms.review.expires': '{time} तक उपयोग न होने पर बंद होगा',
  'forms.review.state.opening': 'खुल रहा है',
  'forms.review.state.open': 'समीक्षा के लिए खुला',
  'forms.review.state.closing': 'बंद हो रहा है',
  'forms.review.state.close-failed': 'बंद होना पुष्ट नहीं हुआ',
  'forms.review.error.form-slot-in-use':
    'यह समीक्षा स्लॉट पहले से खुला है। उसके नियंत्रण उपयोग करें या दूसरा स्लॉट चुनें।',
  'forms.review.error.form-session-limit':
    'दूसरा खोलने से पहले समीक्षा ब्राउज़र बंद करें।',
  'forms.review.error.form-session-missing':
    'यह समीक्षा सत्र अब उपलब्ध नहीं है। सूची ताज़ा करें।',
  'forms.review.error.form-session-closed':
    'ब्राउज़र बंद हो गया। नया समीक्षा सत्र खोलें।',
  'forms.review.error.form-close-failed':
    'ब्राउज़र की सफ़ाई पुष्ट नहीं हुई। सत्र सूची में रखें और बंद करने का फिर प्रयास करें।',
  'forms.review.error.form-focus-unavailable':
    'यह ब्राउज़र समीक्षा विंडो नहीं दिखा सकता।',
  'forms.review.error.form-busy':
    'दूसरी समीक्षा क्रिया चल रही है। उसके पूरा होने तक प्रतीक्षा करें।',
  'forms.review.error.form-timeout':
    'समीक्षा की समय सीमा पूरी हुई। सत्र ताज़ा करें और तैयार होने पर फिर प्रयास करें।',
  'forms.review.error.form-stopped':
    'समीक्षा बंद हो रही है। उपलब्ध सर्वर से जुड़ें।',
  'forms.review.error.server-required':
    'समीक्षा ब्राउज़र प्रबंधित करने के लिए सर्वर से जुड़ें।',
  'forms.review.error.form-review-failed':
    'समीक्षा क्रिया की पुष्टि नहीं हुई। URL और रिपोर्ट सुरक्षित हैं। फिर प्रयास करने से पहले सत्र ताज़ा करें।',
  'forms.fill.title': 'चुने हुए बदलावों की समीक्षा',
  'forms.choices.inspect': 'जाँच के लिए विकल्प खोलें',
  'forms.choices.opened':
    'विकल्प खोलकर पढ़ लिए गए हैं। बदलाव लागू करने से पहले इस पृष्ठ के उत्तरों की नई योजना बनाएँ।',
  'forms.choices.uncertain':
    'विकल्पों की जाँच की पुष्टि नहीं हुई। बदलाव से पहले ब्राउज़र देखें और नई योजना बनाएँ। {code}',
  'forms.choices.refused':
    'क्लिक करने से पहले विकल्पों की जाँच अस्वीकार हुई। वर्तमान पृष्ठ के लिए नई योजना बनाएँ। {code}',
  'forms.fill.hint':
    'नीचे फ़ील्ड चुनें और केवल उनके प्रस्ताव लागू करें। टेक्स्ट फ़ील्ड, मूल नियंत्रण और खुले ARIA चेकबॉक्स, पूरे रेडियो समूह और एकल विकल्प समर्थित हैं। मौजूदा उत्तर बदलने के लिए स्पष्ट अनुमति चाहिए। जमा करना और अगले पृष्ठ पर जाना आपके हाथ में है; साइटें संपादन के दौरान बदलाव सहेज सकती हैं।',
  'forms.fill.select': 'यह प्रस्ताव लागू करें',
  'forms.fill.count': '{count} चुने गए · अधिकतम {limit}',
  'forms.fill.replace':
    'चुने हुए बदलावों से प्रभावित मौजूदा उत्तर बदलने की अनुमति दें',
  'forms.fill.apply': 'चुने हुए बदलाव लागू करें',
  'forms.fill.error':
    'परिणाम की पुष्टि नहीं हुई ({code})। चयन रखा गया है। रसीद पाने के लिए वही योजना दोबारा आज़माएँ; पहले से किया गया लागूकरण दोहराया नहीं जाएगा।',
  'forms.fill.state.applied':
    'सभी चुने हुए बदलावों की पुष्टि हुई। भेजने से पहले फ़ॉर्म के ब्राउज़र में समीक्षा करें।',
  'forms.fill.state.partial':
    'कुछ बदलावों की पुष्टि हुई। वर्तमान पृष्ठ जाँचें और बाकी फ़ील्ड के लिए नई योजना बनाएँ।',
  'forms.fill.state.uncertain':
    'किसी बदलाव के प्रयास का परिणाम अनिश्चित है। फिर योजना बनाने से पहले ब्राउज़र और वर्तमान रिपोर्ट जाँचें।',
  'forms.fill.state.refused':
    'कोई फ़ील्ड बदलने से पहले बदलाव अस्वीकार हुए। वर्तमान पृष्ठ पढ़ें और नई योजना बनाएँ।',
  'forms.fill.refusal': 'कारण: {code}',
  'forms.fill.receipt': '{field}: {status}',
  'forms.fill.receipt.applied': 'लागू और दोबारा पढ़कर पुष्टि',
  'forms.fill.receipt.unchanged': 'पहले से समान; नहीं बदला',
  'forms.fill.receipt.uncertain': 'परिणाम अनिश्चित',
  'forms.fill.receipt.not-attempted': 'प्रयास नहीं हुआ',
  'forms.upload.hint':
    'इस फ़ील्ड के लिए PDF जीवनवृत्त चुनें (अधिकतम 8 MiB)। साइट उसे तुरंत अपलोड कर सकती है। भेजने से पहले फ़ॉर्म जाँचें; संलग्न करने के बाद नई उत्तर योजना चाहिए।',
  'forms.upload.choose': 'PDF जीवनवृत्त',
  'forms.upload.selected': 'चुना गया: {name} · {size} बाइट',
  'forms.upload.replace': 'वर्तमान संलग्न फ़ाइल बदलने की अनुमति दें',
  'forms.upload.attach': 'चुना गया PDF संलग्न करें',
  'forms.upload.attached':
    '{name} संलग्न हुआ और सामग्री सत्यापित हुई। अन्य बदलावों के लिए नई योजना की समीक्षा करें।',
  'forms.upload.uncertain':
    'संलग्न होने की पुष्टि नहीं हुई ({code})। दोबारा प्रयास से पहले वास्तविक फ़ॉर्म जाँचें।',
  'forms.upload.refused':
    'संलग्न करने का प्रयास नहीं हुआ ({code})। वर्तमान पृष्ठ की नई योजना बनाएँ।',
};
