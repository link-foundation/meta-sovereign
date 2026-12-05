import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import {
  verifyTemplateBareIpv6Guards,
  verifyTemplateIpv6Guards,
} from '../../js/tests/helpers/e2e-question-templates.mjs';

const bare = process.argv.includes('--bare');
const verifyGuard = bare
  ? verifyTemplateBareIpv6Guards
  : verifyTemplateIpv6Guards;
const name = bare ? 'bare-ipv6' : 'ipv6';
await runBrowserScenarios(`question-template-${name}`, [
  (browser) =>
    verifyGuard(browser, {
      screenshots: `docs/screenshots/issue-56-template-${name}-guard`,
      before: process.argv.includes('--before'),
    }),
]);
