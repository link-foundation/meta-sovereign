import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { verifyWhatsappCloudImport } from './helpers/e2e-whatsapp-cloud-import.mjs';

await runBrowserScenarios('whatsapp-cloud-import', [verifyWhatsappCloudImport]);
