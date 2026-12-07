import { chromium, webkit } from 'playwright';
import { verifyNativeApplicationResumeComparison } from '../../js/tests/helpers/e2e-application-resume-comparison.mjs';

const engine = process.env.E2E_BROWSER === 'webkit' ? webkit : chromium;
const browser = await engine.launch({
  executablePath: process.env.E2E_EXECUTABLE_PATH || undefined,
});
try {
  const aliasDraftScreenshots = process.argv[2];
  const separateAliasEditor = process.argv.includes('--managed-editor')
    ? 'managed'
    : process.argv.includes('--separate-editor');
  if (process.argv.includes('--workplace-alias')) {
    await verifyNativeApplicationResumeComparison(browser, {
      workplaceAlias: true,
      workplaceAliasBefore: process.argv.includes('--before'),
      aliasDraftScreenshots,
    });
    console.log(
      `[workplace-alias] ${process.argv.includes('--before') ? 'published draft missing' : 'owner Save verified after reload'}`
    );
  } else {
    await verifyNativeApplicationResumeComparison(browser, {
      aliasDraftBefore: !separateAliasEditor,
      separateAliasEditorBefore: separateAliasEditor,
      aliasDraftScreenshots,
      workplaceAlias: false,
    });
    await verifyNativeApplicationResumeComparison(browser, {
      aliasDraft: true,
      separateAliasEditor,
      aliasDraftScreenshots,
      workplaceAlias: false,
    });
  }
} finally {
  await browser.close();
}
