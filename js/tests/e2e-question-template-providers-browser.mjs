import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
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

await runBrowserScenarios('question-template-providers', [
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
]);
