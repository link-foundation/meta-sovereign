import { chromium } from 'playwright';
import { verifyNativeApplicationResumeComparison } from '../../js/tests/helpers/e2e-application-resume-comparison.mjs';

const executablePath = process.env.E2E_EXECUTABLE_PATH;
const browser = await chromium.launch({
  headless: true,
  ...(executablePath ? { executablePath } : {}),
});
try {
  console.log(
    JSON.stringify(
      await verifyNativeApplicationResumeComparison(browser, {
        previousClassifier: process.argv.includes('--previous-classifier'),
        screenshots: process.argv[2],
      })
    )
  );
} finally {
  await browser.close();
}
