import { chromium } from 'playwright';
import { verifyNativeApplicationResumeComparison } from '../../js/tests/helpers/e2e-application-resume-comparison.mjs';

const browser = await chromium.launch({
  executablePath: process.env.E2E_EXECUTABLE_PATH || undefined,
});
try {
  const aliasDraftScreenshots = process.argv[2];
  await verifyNativeApplicationResumeComparison(browser, {
    aliasDraftBefore: true,
    aliasDraftScreenshots,
  });
  await verifyNativeApplicationResumeComparison(browser, {
    aliasDraft: true,
    aliasDraftScreenshots,
  });
} finally {
  await browser.close();
}
