import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyUnreadLinkedForms } from '../../js/tests/helpers/e2e-unread-linked-forms.mjs';

await runBrowserScenarios(
  'unread-sms-before-form',
  [
    (browser) =>
      verifyUnreadLinkedForms(browser, {
        withSmsDestination: true,
        before: process.argv.includes('--before'),
        screenshots: 'docs/screenshots/issue-56-unread-sms-form',
      }),
  ],
  { nativeFocus: true }
);
