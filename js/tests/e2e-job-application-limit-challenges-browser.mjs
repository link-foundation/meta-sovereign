import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { verifyNativeApplicationLimitChallenge } from './helpers/e2e-application-limit-challenge.mjs';
import { verifyNativeHhCaptcha } from './helpers/e2e-hh-captcha.mjs';

await runBrowserScenarios('job-application-limit-challenges', [
  verifyNativeHhCaptcha,
  verifyNativeApplicationLimitChallenge,
]);
