import { chromium } from 'playwright';
import { verifyNativeApplicationInsights } from '../../js/tests/helpers/e2e-application-insights.mjs';

const executablePath = process.env.E2E_EXECUTABLE_PATH;
const browser = await chromium.launch({
  headless: true,
  ...(executablePath ? { executablePath } : {}),
});
try {
  for (const before of [true, false]) {
    console.log(
      JSON.stringify(
        await verifyNativeApplicationInsights(browser, {
          before,
          screenshots: process.argv[2],
        })
      )
    );
  }
} finally {
  await browser.close();
}
