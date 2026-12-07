import { questionApiLinksServer } from '../../../experiments/issue-56/question-api-links-server.mjs';
import {
  apiLink,
  apiContactTargets,
  apiLinkAutomation,
  seedApiContactStore,
} from '../../../experiments/issue-56/question-api-links-fixture.mjs';
import { verifyStoredQuestionLinks } from './e2e-stored-question-links.mjs';
import { seedTelegramButtonStore } from '../../../experiments/issue-56/question-telegram-buttons-fixture.mjs';
import {
  archivedArticleQuestion,
  archivedCoverQuestion,
  archivedMediaQuestion,
  archivedTableQuestion,
  seedTelegramDesktopRichStore,
  seedTelegramInlineStore,
  seedTelegramMapStore,
  seedTelegramRichStore,
  syntheticTelegramMapUrl,
} from '../../../experiments/issue-56/question-telegram-rich-fixture.mjs';

export const verifyApiQuestionLinks = (browser, options = {}) =>
  verifyStoredQuestionLinks(browser, {
    ...options,
    fixtureFactory: questionApiLinksServer,
    automation: apiLinkAutomation.id,
    target: apiLink.first,
  });

export const verifyApiQuestionContact = (browser, options = {}) =>
  verifyStoredQuestionLinks(browser, {
    ...options,
    fixtureFactory: () => questionApiLinksServer(seedApiContactStore),
    automation: apiLinkAutomation.id,
    target: apiContactTargets.phone,
  });

export const verifyTelegramQuestionButtons = (browser, options = {}) =>
  verifyStoredQuestionLinks(browser, {
    ...options,
    fixtureFactory: () => questionApiLinksServer(seedTelegramButtonStore),
    automation: apiLinkAutomation.id,
    target: apiLink.first,
  });

export const verifyTelegramRichLinks = (browser, options = {}) =>
  verifyStoredQuestionLinks(browser, {
    ...options,
    fixtureFactory: () => questionApiLinksServer(seedTelegramRichStore),
    automation: apiLinkAutomation.id,
    target: apiLink.first,
  });

export const verifyTelegramRichMap = (browser, options = {}) =>
  verifyStoredQuestionLinks(browser, {
    ...options,
    fixtureFactory: () => questionApiLinksServer(seedTelegramMapStore),
    automation: apiLinkAutomation.id,
    target: syntheticTelegramMapUrl,
  });

export const verifyTelegramRichInline = (browser, options = {}) =>
  verifyStoredQuestionLinks(browser, {
    ...options,
    fixtureFactory: () => questionApiLinksServer(seedTelegramInlineStore),
    automation: apiLinkAutomation.id,
    targets: [],
    requiresReview: options.before === true,
    match: options.before ? 'approximate' : 'exact',
  });

export const verifyTelegramDesktopRichLinks = (browser, options = {}) =>
  verifyStoredQuestionLinks(browser, {
    ...options,
    beforeMissingDraft: true,
    fixtureFactory: () => questionApiLinksServer(seedTelegramDesktopRichStore),
    automation: apiLinkAutomation.id,
    target: apiLink.first,
  });

export const verifyTelegramDesktopTableLinks = (browser, options = {}) =>
  verifyStoredQuestionLinks(browser, {
    ...options,
    beforeMissingDraft: true,
    fixtureFactory: () =>
      questionApiLinksServer(() =>
        seedTelegramDesktopRichStore(archivedTableQuestion(apiLink.first))
      ),
    automation: apiLinkAutomation.id,
    target: apiLink.first,
  });

export const verifyTelegramDesktopCoverLinks = (browser, options = {}) =>
  verifyStoredQuestionLinks(browser, {
    ...options,
    beforeMissingDraft: true,
    fixtureFactory: () =>
      questionApiLinksServer(() =>
        seedTelegramDesktopRichStore(archivedCoverQuestion(apiLink.first))
      ),
    automation: apiLinkAutomation.id,
    target: apiLink.first,
  });

export const verifyTelegramDesktopMediaLinks = (browser, options = {}) =>
  verifyStoredQuestionLinks(browser, {
    ...options,
    beforeMissingDraft: true,
    fixtureFactory: () =>
      questionApiLinksServer(() =>
        seedTelegramDesktopRichStore(archivedMediaQuestion(apiLink.first))
      ),
    automation: apiLinkAutomation.id,
    target: apiLink.first,
  });

export const verifyTelegramDesktopArticleLinks = (browser, options = {}) =>
  verifyStoredQuestionLinks(browser, {
    ...options,
    beforeMissingDraft: true,
    fixtureFactory: () =>
      questionApiLinksServer(() =>
        seedTelegramDesktopRichStore(archivedArticleQuestion(apiLink.first))
      ),
    automation: apiLinkAutomation.id,
    target: apiLink.first,
  });
