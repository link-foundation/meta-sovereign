import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { verifyDiagnostics } from './helpers/e2e-diagnostics.mjs';
import { verifyDesktopClipboard } from './helpers/e2e-desktop-clipboard.mjs';

await runBrowserScenarios('desktop-diagnostics', [
  verifyDiagnostics,
  verifyDesktopClipboard,
]);
