export const questionInvitation =
  /приглаша[\p{L}]*|приглашен[\p{L}]*|собеседован[\p{L}]*|\b(?:invite[sd]?|invitations?|interviews?)\b|साक्षात्कार|आमंत्रित|面试|邀请/iu;

const QUESTION_ACTION =
  /https?:|www\.|tg:\/\/|t\.me\/|@[\p{L}\p{N}_]+|\b(?:send|provide|complete|fill|click|follow|book|schedule|join|reply|confirm|calls?|contact|assignments?|forms?|take (?:a|the) test)\b|пришлите|отправьте|заполните|перейдите|пройдите|свяжитесь|позвоните|ответьте|подтвердите|задани[\p{L}]*|анкет[\p{L}]*|भेजें|भरें|संपर्क करें|कॉल करें|请(?:填写|发送|提供|参加|回复)|表单|问卷|作业|通话/iu;

const FOLLOW_UP_REQUESTS = [
  /\b(?:take|do|solve|finish|attempt|complete|work on)\s+(?:(?:the|a|an|our|this|short|brief|technical|coding|online|written|practical)\s+){0,4}(?:take[\s-]home(?:\s+(?:exercise|test|task))?|assessments?|exercises?|case stud(?:y|ies)|coding tasks?|technical tests?)\b/iu,
  /\b(?:submit|upload|dm|email)\s+(?:(?:me|us|your|the|a|an|this)\s+){0,2}(?:solutions?|answers?|responses?|results?|files?|cv|r[eé]sum[eé])\b/iu,
  /\b(?:let['’]?s\s+meet|(?:ring|phone)\s+(?:us|me|our (?:team|office)))\b/iu,
  /\blet['’]?s\s+(?:hop|jump)\s+on\s+(?:zoom|google meet|(?:microsoft )?teams)\b/iu,
  /\b(?:please\s+dial\s+in|dial\s+in\s+at\s+\d{1,2})\b/iu,
  /(?<!\p{L})давайте\s+(?:пообщаемся|поговорим|созвонимся)\s+(?:в|через|по)\s+(?:zoom|google meet|teams|зум[еа]?)(?!\p{L})/iu,
  /कृपया\s+(?:zoom|google meet|teams)\s+पर\s+जुड़ें(?![\p{L}\p{M}])/iu,
  /(?:请|請)\s{0,8}(?:用|使用)\s{0,8}(?:腾讯会议|騰訊會議|zoom|google meet|teams)\s{0,8}(?:[聊談谈](?:一?下)?|开会|開會|通話)/iu,
  /(?<!\p{L})(?:решите|выполните|сделайте|сдайте)\s+(?:(?:этот|это|наш|наше|небольшой|практический|технический|письменный)\s+){0,4}(?:кейс|тест|задачу|упражнение|проверку)(?!\p{L})/iu,
  /(?:परीक्षा|परीक्षण|टेस्ट|अभ्यास)\s+(?:दें|दीजिए|करें|पूरा करें|हल करें)(?![\p{L}\p{M}])/u,
  /(?:请|請|麻烦|麻煩)\s{0,8}(?:[你您]\s{0,8})?(?:完成|做(?:一?下)?|参加|參加|提交|通过|通過)\s{0,8}(?:(?:[这這该該本一][个個项項份]?|[个個项項份])\s{0,8})?(?:笔试|筆試|測驗|测验|测评|測評|测试|測試|练习|練習|考核)/u,
];

export const containsFollowUpRequest = (text) =>
  FOLLOW_UP_REQUESTS.some((request) => request.test(text));

export const hasQuestionAction = (text) =>
  QUESTION_ACTION.test(text) || containsFollowUpRequest(text);
