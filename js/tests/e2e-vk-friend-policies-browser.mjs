import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { verifyVkDesktopPolicy } from './helpers/e2e-vk-desktop-policy.mjs';
import { verifyVkCancelled } from './helpers/e2e-vk-cancelled.mjs';
import { verifyVkGreet } from './helpers/e2e-vk-greet.mjs';
import { verifyVkReengage } from './helpers/e2e-vk-reengage.mjs';

await runBrowserScenarios('vk-friend-policies', [
  verifyVkDesktopPolicy,
  verifyVkCancelled,
  verifyVkGreet,
  verifyVkReengage,
]);
