import { questionBrowserProbe } from './question-browser-probe.mjs';
import { verifyConditionalRejectionNotice } from '../../js/tests/helpers/e2e-notice-policy.mjs';

await questionBrowserProbe(
  { screenshots: process.argv[2] },
  verifyConditionalRejectionNotice
);
