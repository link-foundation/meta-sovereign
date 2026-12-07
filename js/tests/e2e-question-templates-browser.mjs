import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import {
  verifyQuestionTemplates,
  verifyExactQuestionBoundary,
  verifyTemplateArabicQuestionGuards,
  verifyTemplateAssessmentGuards,
  verifyTemplateMeetingGuards,
  verifyTemplateBoundaryGuards,
  verifyTemplateContactGuards,
  verifyTemplateLinkGuards,
  verifyTemplatePhoneGuards,
  verifyTemplatePrefixGuards,
  verifyTemplateRequestGuards,
  verifyTemplateSmsGuards,
} from './helpers/e2e-question-templates.mjs';
import { verifyHiddenQuestionLinks } from './helpers/e2e-question-hidden-links.mjs';
import {
  verifyApiQuestionContact,
  verifyApiQuestionLinks,
  verifyTelegramDesktopArticleLinks,
  verifyTelegramDesktopCoverLinks,
  verifyTelegramDesktopMediaLinks,
  verifyTelegramDesktopRichLinks,
  verifyTelegramQuestionButtons,
  verifyTelegramRichLinks,
  verifyTelegramRichInline,
  verifyTelegramRichMap,
} from './helpers/e2e-question-api-links.mjs';
import { verifyMetaQuestionLinks } from './helpers/e2e-question-meta-links.mjs';
import { verifyVkQuestionLinks } from './helpers/e2e-question-vk-links.mjs';
import {
  verifyWhatsappContactLinks,
  verifyWhatsappQuestionLinks,
  verifyWhatsappSelection,
} from './helpers/e2e-question-whatsapp-links.mjs';

await runBrowserScenarios('question-templates', [
  verifyQuestionTemplates,
  verifyTemplateLinkGuards,
  verifyTemplateRequestGuards,
  verifyHiddenQuestionLinks,
  verifyApiQuestionLinks,
  verifyApiQuestionContact,
  verifyTelegramQuestionButtons,
  verifyTelegramRichLinks,
  verifyTelegramRichInline,
  verifyTelegramRichMap,
  verifyTelegramDesktopRichLinks,
  verifyTelegramDesktopCoverLinks,
  verifyTelegramDesktopMediaLinks,
  verifyTelegramDesktopArticleLinks,
  verifyVkQuestionLinks,
  verifyMetaQuestionLinks,
  verifyWhatsappQuestionLinks,
  verifyWhatsappContactLinks,
  verifyWhatsappSelection,
  verifyTemplateBoundaryGuards,
  verifyTemplatePrefixGuards,
  verifyTemplateContactGuards,
  verifyTemplatePhoneGuards,
  verifyTemplateSmsGuards,
  verifyTemplateAssessmentGuards,
  verifyTemplateMeetingGuards,
  verifyTemplateArabicQuestionGuards,
  verifyExactQuestionBoundary,
]);
