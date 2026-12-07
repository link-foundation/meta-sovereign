import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import {
  verifyTelegramDesktopArticleLinks,
  verifyTelegramDesktopCoverLinks,
  verifyTelegramDesktopMediaLinks,
  verifyTelegramDesktopRichLinks,
  verifyTelegramDesktopTableLinks,
  verifyTelegramQuestionButtons,
  verifyTelegramRichLinks,
  verifyTelegramRichInline,
  verifyTelegramRichMap,
} from '../../js/tests/helpers/e2e-question-api-links.mjs';

const scenarios = [
  [
    '--desktop-rich',
    'telegram-desktop-rich-questions',
    verifyTelegramDesktopRichLinks,
  ],
  ['--rich', 'telegram-rich-questions', verifyTelegramRichLinks],
  ['--rich-inline', 'telegram-rich-inline-questions', verifyTelegramRichInline],
  ['--rich-map', 'telegram-rich-map-questions', verifyTelegramRichMap],
  [
    '--desktop-table',
    'telegram-desktop-table-questions',
    verifyTelegramDesktopTableLinks,
  ],
  [
    '--desktop-cover',
    'telegram-desktop-cover-questions',
    verifyTelegramDesktopCoverLinks,
  ],
  [
    '--desktop-media',
    'telegram-desktop-media-questions',
    verifyTelegramDesktopMediaLinks,
  ],
  [
    '--desktop-article',
    'telegram-desktop-article-questions',
    verifyTelegramDesktopArticleLinks,
  ],
];
const [, group, verify] = scenarios.find(([flag]) =>
  process.argv.includes(flag)
) ?? [null, 'telegram-question-buttons', verifyTelegramQuestionButtons];
await runBrowserScenarios(group, [
  (browser) =>
    verify(browser, {
      screenshots: process.argv.includes('--screenshots')
        ? `docs/screenshots/issue-56-${group}`
        : undefined,
      before: process.argv.includes('--before'),
    }),
]);
