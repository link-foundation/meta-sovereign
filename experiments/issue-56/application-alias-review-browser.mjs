import { chromium } from 'playwright';
import { verifyNativeApplicationResumeComparison } from '../../js/tests/helpers/e2e-application-resume-comparison.mjs';

const browser = await chromium.launch({
  executablePath: process.env.E2E_EXECUTABLE_PATH || undefined,
});
try {
  const aliasDraftScreenshots = process.argv[2];
  const separateAliasEditor = process.argv.includes('--managed-editor')
    ? 'managed'
    : process.argv.includes('--separate-editor');
  await verifyNativeApplicationResumeComparison(browser, {
    aliasDraftBefore: !separateAliasEditor,
    separateAliasEditorBefore: separateAliasEditor,
    aliasDraftScreenshots,
  });
  await verifyNativeApplicationResumeComparison(browser, {
    aliasDraft: true,
    separateAliasEditor,
    aliasDraftScreenshots,
  });
} finally {
  await browser.close();
}
