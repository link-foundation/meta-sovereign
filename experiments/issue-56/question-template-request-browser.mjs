import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import {
  verifyExactQuestionBoundary,
  verifyTemplateArabicQuestionGuards,
  verifyTemplateAssessmentGuards,
  verifyTemplateMeetingGuards,
  verifyTemplateBoundaryGuards,
  verifyTemplatePrefixGuards,
  verifyTemplateRequestGuards,
} from '../../js/tests/helpers/e2e-question-templates.mjs';

const variants = [
  ['exact-boundary', verifyExactQuestionBoundary],
  ['arabic-question', verifyTemplateArabicQuestionGuards],
  ['boundary', verifyTemplateBoundaryGuards],
  ['prefix', verifyTemplatePrefixGuards],
  ['request', verifyTemplateRequestGuards],
  ['assessment', verifyTemplateAssessmentGuards],
  ['meeting', verifyTemplateMeetingGuards],
];
const [kind, verify] = variants.find(([name]) =>
  process.argv.includes(`--${name}`)
) ?? ['request', verifyTemplateRequestGuards];

await runBrowserScenarios(`question-template-${kind}`, [
  (browser) =>
    verify(browser, {
      before: process.argv.includes('--before'),
      screenshots: process.env.QUESTION_SCREENSHOT_DIR,
    }),
]);
