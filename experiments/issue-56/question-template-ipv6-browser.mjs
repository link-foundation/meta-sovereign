import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyTemplateIpv6Guards } from '../../js/tests/helpers/e2e-question-templates.mjs';

await runBrowserScenarios('question-template-ipv6', [
  (browser) =>
    verifyTemplateIpv6Guards(browser, {
      screenshots: 'docs/screenshots/issue-56-template-ipv6-guard',
      before: process.argv.includes('--before'),
    }),
]);
