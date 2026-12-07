import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { verifyVkFriends } from './helpers/e2e-vk-friends.mjs';
import { verifyVkFriendPriority } from './helpers/e2e-vk-friend-priority.mjs';
import { verifyVkFriendStats } from './helpers/e2e-vk-friend-stats.mjs';
import { verifyRunnerLog } from './helpers/e2e-runner-log.mjs';
await runBrowserScenarios('vk-friends', [
  verifyVkFriends,
  verifyVkFriendPriority,
  verifyVkFriendStats,
  verifyRunnerLog,
]);
