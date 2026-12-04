import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { verifyVkDiscovery } from './helpers/e2e-vk-discovery.mjs';
import { verifyVkCache } from './helpers/e2e-vk-cache.mjs';
import { verifyVkStickers } from './helpers/e2e-vk-stickers.mjs';
import { verifyVkSendQueue } from './helpers/e2e-vk-send-queue.mjs';

await runBrowserScenarios('vk-cached-data', [
  verifyVkStickers,
  verifyVkCache,
  verifyVkSendQueue,
  verifyVkDiscovery,
]);
