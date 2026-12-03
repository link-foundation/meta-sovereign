import { chromium } from 'playwright';
import { verifyNativeApplicationResumeComparison } from '../../js/tests/helpers/e2e-application-resume-comparison.mjs';

const executablePath = process.env.E2E_EXECUTABLE_PATH;
const browser = await chromium.launch({
  headless: true,
  ...(executablePath ? { executablePath } : {}),
});
try {
  for (const before of [true, false]) {
    console.log(
      JSON.stringify(
        await verifyNativeApplicationResumeComparison(browser, {
          before,
          mixedRequirements: false,
          screenshots: process.argv[2],
        })
      )
    );
  }
} finally {
  await browser.close();
}
