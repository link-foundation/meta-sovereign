import { questionApiLinksServer } from '../../../experiments/issue-56/question-api-links-server.mjs';
import {
  apiLink,
  apiContactTargets,
  apiLinkAutomation,
  seedApiContactStore,
} from '../../../experiments/issue-56/question-api-links-fixture.mjs';
import { verifyStoredQuestionLinks } from './e2e-stored-question-links.mjs';
import { seedTelegramButtonStore } from '../../../experiments/issue-56/question-telegram-buttons-fixture.mjs';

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
