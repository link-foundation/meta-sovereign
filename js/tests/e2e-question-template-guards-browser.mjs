import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import {
  verifyExactQuestionBoundary,
  verifyTemplateArabicQuestionGuards,
  verifyTemplateAssessmentGuards,
  verifyTemplateMeetingGuards,
  verifyTemplateBoundaryGuards,
  verifyTemplateContactGuards,
  verifyTemplatePhoneGuards,
  verifyTemplatePrefixGuards,
  verifyTemplateSmsGuards,
} from './helpers/e2e-question-templates.mjs';

await runBrowserScenarios('question-template-guards', [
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
