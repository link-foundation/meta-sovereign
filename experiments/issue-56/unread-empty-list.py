"""Reproduce the empty unread-list restoration boundary with synthetic chats."""
import argparse
import os
from pathlib import Path
import subprocess


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('screenshots', type=Path)
parser.add_argument('--parent', action='store_true')
options = parser.parse_args()
root = Path(__file__).resolve().parents[2]
source = root / 'js/src/sources/browser-chat-view-state.js'
working = source.read_bytes()
options.screenshots.mkdir(parents=True, exist_ok=True)
script = """
import { runBrowserScenarios } from './js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifySelectedUnreadNotice } from './js/tests/helpers/e2e-unread-notice-controls.mjs';
await runBrowserScenarios('selected-unread-notice', [
  async function selected(browser) {
    return verifySelectedUnreadNotice(browser, {screenshots: process.argv[1]});
  },
], {nativeFocus: true});
"""

try:
    if options.parent:
        source.write_bytes(subprocess.check_output(
            ['git', 'show', '47deb6cf12bb3954d60bb344d6ac35246cc2e64c:'
             + str(source.relative_to(root))], cwd=root))
    result = subprocess.run(
        ['node', '--input-type=module', '-e', script, str(options.screenshots.resolve())],
        cwd=root, env={
            **os.environ,
            'RUN_BROWSER_E2E': '1',
            'E2E_BROWSER': 'chromium',
            'E2E_REDUCED_EFFECTS': '1',
            'MS_BROWSER_CHAT_VIEW_DEBUG': '1',
            'NODE_OPTIONS': '--max-old-space-size=384 '
                            '--import=./js/tests/helpers/e2e-reduced-effects.mjs',
        }, check=False)
finally:
    if options.parent:
        source.write_bytes(working)

raise SystemExit(result.returncode)
