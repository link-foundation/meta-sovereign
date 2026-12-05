import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { verifyVkWall } from './helpers/e2e-vk-wall.mjs';
import { verifyVkWallParity } from './helpers/e2e-vk-wall-parity.mjs';
import { verifyVkBirthday } from './helpers/e2e-vk-birthday.mjs';
import { verifyVkRetention } from './helpers/e2e-vk-retention.mjs';

await runBrowserScenarios('vk-wall-policies', [
  verifyVkWall,
  verifyVkWallParity,
  verifyVkBirthday,
  verifyVkRetention,
]);
