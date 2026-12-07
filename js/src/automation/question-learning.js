import { messageTime } from '../crm/message-time.js';
import { sourceMessageLinkProperties } from '../sources/message-text-links.js';
// Learn proposals from actual complete turns. Approval is separate from
// observed frequency; importing a conversation never authorizes sending.
import { repliedId } from '../crm/conversation-questions.js';
import {
  asksQuestion,
  exactQuestionKey,
  questionKey,
  splitQuestions,
} from './question-match.js';
import { QA_RULE_PREFIX } from './question-answers.js';
import { answerKeyHash } from './answer-key-hash.js';
import { rejectedAnswer } from './question-policy.js';
import { summaryAnswerPairs } from './question-summary.js';
import { historyOrder } from '../replies/history-order.js';
import { questionProse, splitNumberedAnswers } from './question-lists.js';
import { createAnswerCorrectionGuard } from './question-corrections.js';
import { withNoticePatterns } from './notice-pattern-learning.js';
import { messageLinkProperties } from '../message-link-targets.js';
import { questionTurnBoundary } from './question-message.js';
import {
  noticeCore,
  passiveNotice,
  NO_NOTICE_REPLY,
} from './question-notices.js';
import {
  questionCore,
  isQuestionReminder,
  isContinuationConsent,
  isStandaloneGreeting,
  sufficientAnswer,
  debugQuestionTurn,
} from './question-turns.js';

const privateUrl = (text) => {
  for (const [raw] of text.matchAll(/(?:https?|tg):\/\/[^\s<>]+/giu)) {
    let url;
    let pathname;
    try {
      url = new URL(raw);
      pathname = decodeURIComponent(url.pathname);
    } catch {
      return true;
    }
    if (
      url.protocol === 'tg:' ||
      url.username ||
      url.password ||
      /\/(?:private|invite|joinchat)(?:\/|$)|^\/\+/iu.test(pathname) ||
      /(?:token|key|access|auth|invite|signature|secret|session|code)/iu.test(
        [...url.searchParams.keys()].join(' ')
      ) ||
      url.hash
    ) {
      return true;
    }
  }
  return false;
};
const privateMessageLinks = (message) => {
  try {
    return (
      messageLinkProperties(sourceMessageLinkProperties(message).links).links ??
      []
    ).some(
      (link) =>
        !['https:', 'http:'].includes(new URL(link).protocol) ||
        privateUrl(link)
    );
  } catch {
    return true;
  }
};
const reusable = (text) =>
  text.length <= 12000 &&
  text.trim() !== NO_NOTICE_REPLY &&
  !/\[уточнить|\{\{answer:/iu.test(text) &&
  !privateUrl(text);

const undelivered = (message) =>
  ['accepted', 'pending', 'sending', 'failed', 'unknown'].includes(
    message.delivery ?? message.status
  ) ||
  (message.source === 'hh' &&
    message.via === 'browser' &&
    [undefined, null].includes(message.delivery) &&
    [undefined, null].includes(message.status));
const answerAsksQuestion = (text) => {
  const prose = questionProse(text);
  return prose === null || asksQuestion(prose);
};

const usableAnswer = (question, next, isSelf) =>
  isSelf(next) &&
  !next.deleted &&
  !questionTurnBoundary(next) &&
  !next.pending &&
  !next.failed &&
  !answerAsksQuestion(next.body) &&
  !undelivered(next) &&
  messageTime(next.timestamp) - messageTime(question.timestamp) <= 86400000 &&
  (!repliedId(next) || repliedId(next) === question.id);

const addAlignedParts = (question, text, evidence, add) => {
  const questions = splitQuestions(question);
  const parts = splitNumberedAnswers(text);
  if (questions.length > 1 && parts?.length === questions.length) {
    questions.forEach((part, index) => add(part, parts[index], evidence));
  }
};

const incomingSummary = (message, isSelf) =>
  !isSelf(message) && !message.deleted && !questionTurnBoundary(message)
    ? summaryAnswerPairs(message.body)
    : [];

const usableQuestion = (message, isSelf) =>
  !isSelf(message) &&
  !message.deleted &&
  !questionTurnBoundary(message) &&
  asksQuestion(message.body);

const usableNotice = (message, isSelf) =>
  !isSelf(message) &&
  !message.deleted &&
  !questionTurnBoundary(message) &&
  !isStandaloneGreeting(message.body) &&
  !isContinuationConsent(message.body) &&
  passiveNotice(message.body);

const answerTarget = (question, prior, hasAnswers, message, isSelf) => {
  if (hasAnswers || !prior || !usableAnswer(prior, message, isSelf)) {
    return question;
  }
  const parent = repliedId(message);
  return parent === prior.id ||
    (!parent && !isContinuationConsent(message.body))
    ? prior
    : question;
};
const questionBeforeReminder = (
  question,
  prior,
  hasAnswers,
  message,
  isSelf
) => {
  if (
    hasAnswers ||
    !usableQuestion(message, isSelf) ||
    !isQuestionReminder(message.body)
  ) {
    return null;
  }
  const previous = prior ?? question;
  return previous &&
    usableQuestion(previous, isSelf) &&
    messageTime(message.timestamp) - messageTime(previous.timestamp) <= 86400000
    ? previous
    : null;
};

const learnedIdentity = (text, notice) => {
  const question = notice ? noticeCore(text) : questionCore(text);
  return {
    question,
    key: notice
      ? `notice:${questionKey(question)}`
      : exactQuestionKey(question),
  };
};

const observedRuleId = ({ question, key }, notice, saved, scopeSuffix) => {
  const idFor = (text) =>
    `${QA_RULE_PREFIX}${answerKeyHash(text)}${scopeSuffix}`;
  const id = idFor(key);
  if (notice) {
    return id;
  }
  const legacyKey = questionKey(question);
  const prior = saved.get(legacyKey === key ? id : idFor(legacyKey));
  // A legacy ID dropped clause punctuation. Keep its saved approvals attached
  // to the question the owner actually sees, and give the other clauses
  // their own ID even if the old rule used the unmarked question's hash.
  if (
    prior &&
    prior.kind !== 'notice' &&
    exactQuestionKey(questionCore(prior.question)) === key
  ) {
    return prior.id;
  }
  const alternate = `${id}:clauses`;
  return (prior && legacyKey === key) || saved.has(alternate) ? alternate : id;
};
const observedCount = (context, key, text, count) =>
  context.observeTurn?.(key, text) === false ? 0 : count;

const answerCollection = ({
  policy,
  contract,
  correction,
  rules,
  scopeSuffix = '',
}) => {
  const saved = new Map(rules.map((rule) => [rule.id, rule]));
  const learned = new Map();
  let bytes = 0;
  const retainEvidence = (prior, incoming) => {
    const next = [...new Set([...prior, ...incoming])].slice(0, 100);
    bytes += next
      .slice(prior.length)
      .reduce((size, id) => size + id.length * 2 + 32, 0);
    return next;
  };
  const add = (question, text, evidence, count = 1, context = {}) => {
    const notice = context.notice === true;
    const identity = learnedIdentity(question, notice);
    question = identity.question;
    if (
      !reusable(text) ||
      privateUrl(question) ||
      rejectedAnswer(text, policy) ||
      !correction(question, text, context) ||
      !sufficientAnswer(question, text)
    ) {
      debugQuestionTurn('answer-excluded', { evidence });
      return;
    }
    text = contract(text);
    const key = identity.key;
    count = observedCount(context, key, text, count);
    const group = learned.get(key) ?? {
      id: observedRuleId(identity, notice, saved, scopeSuffix),
      tokens: ['qa-rule'],
      ...(notice ? { kind: 'notice' } : {}),
      question,
      enabled: true,
      sources: [],
      chats: [],
      answers: [],
    };
    const answer = group.answers.find((entry) => entry.text === text);
    if (answer) {
      answer.count += count;
      answer.evidence = retainEvidence(answer.evidence, evidence);
    } else {
      bytes += (question.length + text.length) * 2 + 256;
      if (learned.size >= 1000 && !learned.has(key)) {
        throw new Error(
          'answer rule limit (1000) exceeded; no proposals applied'
        );
      }
      if (group.answers.length >= 100) {
        throw new Error(
          'learned answer capacity exceeded; no proposals applied'
        );
      }
      group.answers.push({
        text,
        count,
        approved: false,
        evidence: retainEvidence([], evidence),
      });
    }
    if (bytes > 8 * 1024 ** 2) {
      throw new Error('learned answer capacity exceeded; no proposals applied');
    }
    learned.set(key, group);
    return true;
  };
  return { add, values: () => withNoticePatterns([...learned.values()]) };
};

// Explicitly paired observations (for example reviewed form fields) share the
// same privacy, contact contraction, rejection and correction guards as chats.
export const createAnswerPairLearner = ({
  policy = {},
  contract = (text) => text,
  rules = [],
  profile = {},
  scopeSuffix,
} = {}) => {
  const collection = answerCollection({
    policy,
    contract,
    rules,
    scopeSuffix,
    correction: createAnswerCorrectionGuard(rules, {
      policy,
      contract,
      profile,
    }),
  });
  return {
    values: collection.values,
    add(question, text, evidence, count = 1, context = {}) {
      if (answerAsksQuestion(text)) {
        return false;
      }
      const accepted = collection.add(question, text, evidence, count, context);
      if (accepted && !context.notice) {
        addAlignedParts(question, text, evidence, (part, answer, ids) =>
          collection.add(part, answer, ids, count, context)
        );
      }
      return accepted === true;
    },
  };
};

// Keep one pending question, its immediate reminder and at most 20 bubbles.
const createTurnReader = (isSelf, onTurn, onSummary, initial = {}) => {
  let { question, priorQuestion, answers = [] } = initial;
  const discard = () => {
    question = null;
    priorQuestion = null;
    answers = [];
  };
  const finish = () => {
    if (question && answers.length) {
      onTurn(question, answers);
    }
    discard();
  };
  return {
    pending: () => Boolean(question || priorQuestion),
    contains: (id) => answers.some((answer) => answer.id === id),
    fork(onRevisedTurn) {
      return createTurnReader(isSelf, onRevisedTurn, () => {}, {
        question,
        priorQuestion,
        answers: [...answers],
      });
    },
    accept(message) {
      if (privateMessageLinks(message)) {
        // A private continuation invalidates the whole pending answer, including
        // any preceding public fragment. Never learn a truncated response.
        if (isSelf(message)) {
          discard();
        } else {
          finish();
        }
        return;
      }
      const target = answerTarget(
        question,
        priorQuestion,
        answers.length > 0,
        message,
        isSelf
      );
      if (target && usableAnswer(target, message, isSelf)) {
        if (isStandaloneGreeting(message.body)) {
          debugQuestionTurn('greeting-excluded', { message: message.id });
          return;
        }
        if (target !== question) {
          debugQuestionTurn('answer-before-reminder', {
            question: target.id,
            answer: message.id,
          });
        }
        question = target;
        priorQuestion = null;
        if (message.body?.trim()) {
          answers.push(message);
        }
        if (answers.length === 20) {
          finish();
        }
        return;
      }
      const previous = questionBeforeReminder(
        question,
        priorQuestion,
        answers.length > 0,
        message,
        isSelf
      );
      finish();
      const summaries = incomingSummary(message, isSelf);
      if (summaries.length) {
        onSummary(message, summaries);
      } else if (
        usableQuestion(message, isSelf) ||
        usableNotice(message, isSelf)
      ) {
        question = message;
        priorQuestion = previous;
      }
    },
    discard,
    finish,
  };
};

// Branch only for the one revised source bubble and stop once it leaves the
// pending turn. Ordinary transcript reads continue through the same reader.
export const createAnswerLearner = ({
  self = ['me'],
  policy = {},
  contract = (text) => text,
  rules = [],
  profile = {},
  includeSummaries = true,
} = {}) => {
  const isSelf = (message) =>
    message.out === true ||
    message.outgoing === true ||
    self.includes(message.sender);
  const correction = createAnswerCorrectionGuard(rules, {
    policy,
    contract,
    profile,
  });
  const collection = answerCollection({ policy, contract, correction, rules });
  const observations = new Set();
  let observationBytes = 0;
  let branches = [];
  const record = (question, answers, revision = null) => {
    const text = answers.map((answer) => answer.body.trim()).join('\n');
    const evidence = answers.map((answer) => answer.id);
    const context = { ...question, notice: usableNotice(question, isSelf) };
    if (revision || answers.some((answer) => answer.versionHead)) {
      const turn = [question.id, ...evidence];
      context.observeTurn = (key, answer) => {
        const observation = JSON.stringify([turn, key, answer]);
        if (observations.has(observation)) {
          return false;
        }
        observationBytes += observation.length * 2 + 64;
        if (observationBytes > 8 * 1024 ** 2) {
          throw new Error(
            'answer revision capacity exceeded; no proposals applied'
          );
        }
        observations.add(observation);
        return true;
      };
    }
    if (revision?.revisionId.length <= 500) {
      evidence.push(revision.revisionId);
    }
    if (context.notice) {
      debugQuestionTurn('notice-pair-observed', {
        question: question.id,
        answers: evidence,
      });
    }
    collection.add(question.body.trim(), text, evidence, 1, context);
    if (!context.notice) {
      addAlignedParts(question.body, text, evidence, (part, answer, ids) =>
        collection.add(part, answer, ids, 1, context)
      );
    }
  };
  const reader = createTurnReader(isSelf, record, (message, summaries) => {
    if (includeSummaries) {
      for (const pair of summaries) {
        collection.add(pair.question, pair.text, [message.id], 0, message);
      }
    }
  });
  const confirmedOutgoing = (message) =>
    isSelf(message) &&
    !message.deleted &&
    !questionTurnBoundary(message) &&
    !message.pending &&
    !message.failed &&
    !undelivered(message);
  return {
    canReplay: (message) => reader.pending() && confirmedOutgoing(message),
    accept(message, earlier = []) {
      const alternates = earlier.filter(confirmedOutgoing).map((revision) => ({
        revision,
        reader: reader.fork((question, answers) => {
          if (answers.includes(revision)) {
            record(question, answers, revision);
          }
        }),
      }));
      reader.accept(message);
      for (const branch of branches) {
        branch.reader.accept(message);
      }
      branches = branches.filter((branch) => branch.reader.contains(branch.id));
      for (const { revision, reader: alternate } of alternates) {
        alternate.accept(revision);
        if (alternate.contains(revision.id)) {
          branches.push({ reader: alternate, id: revision.id });
        }
      }
    },
    discardTurn() {
      reader.discard();
      branches = [];
    },
    finishChat() {
      reader.finish();
      for (const branch of branches) {
        branch.reader.finish();
      }
      branches = [];
      observations.clear();
      observationBytes = 0;
    },
    rules: () => collection.values(),
  };
};

export const learnAnswerRules = (messages, options = {}) => {
  const unique = new Map(
    messages
      .filter((message) => message?.id)
      .map((message) => [message.id, message])
  );
  const chats = new Map();
  for (const message of unique.values()) {
    const key = JSON.stringify([message.source, message.chat]);
    const list = chats.get(key) ?? [];
    list.push(message);
    chats.set(key, list);
  }
  const learner = createAnswerLearner(options);
  for (const list of chats.values()) {
    // Missing chronology cannot establish adjacency. Keep service records,
    // including those without a body, so they cannot disappear between turns.
    if (
      list.some((message) => !Number.isFinite(messageTime(message.timestamp)))
    ) {
      continue;
    }
    for (const message of [...list].sort(historyOrder)) {
      learner.accept(message);
    }
    learner.finishChat();
  }
  return learner.rules();
};
