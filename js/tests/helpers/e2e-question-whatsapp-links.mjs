import { questionApiLinksServer } from '../../../experiments/issue-56/question-api-links-server.mjs';
import {
  seedWhatsappContactLinks,
  seedWhatsappQuestionLinks,
  seedWhatsappSelection,
  whatsappContactTargets,
  whatsappQuestionAutomation,
  whatsappTarget,
} from '../../../experiments/issue-56/question-whatsapp-links-fixture.mjs';
import { verifyStoredQuestionLinks } from './e2e-stored-question-links.mjs';

export const questionWhatsappLinksServer = ({ contact = false } = {}) =>
  questionApiLinksServer(
    contact ? seedWhatsappContactLinks : seedWhatsappQuestionLinks
  );

export const verifyWhatsappQuestionLinks = (browser, options = {}) =>
  verifyStoredQuestionLinks(browser, {
    ...options,
    fixtureFactory: questionWhatsappLinksServer,
    automation: whatsappQuestionAutomation.id,
    target: whatsappTarget,
  });

export const verifyWhatsappContactLinks = (browser, options = {}) =>
  verifyStoredQuestionLinks(browser, {
    ...options,
    fixtureFactory: () => questionWhatsappLinksServer({ contact: true }),
    automation: whatsappQuestionAutomation.id,
    targets: whatsappContactTargets,
  });

export const questionWhatsappSelectionServer = () =>
  questionApiLinksServer(seedWhatsappSelection);

export const verifyWhatsappSelection = (browser, options = {}) =>
  verifyStoredQuestionLinks(browser, {
    ...options,
    fixtureFactory: questionWhatsappSelectionServer,
    automation: whatsappQuestionAutomation.id,
    targets: [],
    expectDraft: options.before === true,
  });
