import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { webkit } from 'playwright';
import { desktopLandingFixture } from './desktop-landing-browser-fixture.mjs';
import { partialLandingRelease } from './desktop-landing-fixture.mjs';
import { runnerApiFixture } from './runner-api-fixture.mjs';
import {
  TUTORIAL_STORAGE_KEY,
  TUTORIAL_VERSION,
} from '../../js/src/web/tutorial.js';

const directory = process.env.PHONE_LAYOUT_SCREENSHOTS;
const original = process.env.PHONE_LAYOUT_BEFORE_CSS_DIR;
const viewport = { width: 390, height: 844 };

const capture = async (browser, fixture, config, phase) => {
  const page = await browser.newPage({ viewport, locale: 'ru-RU' });
  try {
    if (phase === 'before') {
      const css = await readFile(join(original, config.css), 'utf8');
      await page.route(`**/${config.css}`, (route) =>
        route.fulfill({ contentType: 'text/css', body: css })
      );
    }
    await config.setup(page);
    await page.goto(`${fixture.base}${config.path}`);
    await page.locator(config.target).first().waitFor({ state: 'visible' });
    if (config.css === 'app.css') {
      await page.locator('.topbar .mode-badge.reconnecting').waitFor();
    }
    const layout = await page.evaluate(() => {
      const width = document.documentElement.scrollWidth;
      const viewport = globalThis.innerWidth;
      const overflow = [];
      for (const node of document.querySelectorAll('body *')) {
        const { right, width } = node.getBoundingClientRect();
        if (width && right > viewport) {
          overflow.push({
            tag: node.localName,
            className: node.getAttribute('class'),
            action: node.getAttribute('data-action'),
            parent: node.parentElement?.getAttribute('class'),
            right: Math.round(right),
          });
          if (overflow.length === 8) {
            break;
          }
        }
      }
      return { width, viewport, overflow };
    });
    console.log(JSON.stringify({ page: config.name, phase, ...layout }));
    if (directory) {
      if (config.css === 'app.css') {
        await page.screenshot({
          path: join(directory, `header-${phase}.png`),
          clip: { x: 0, y: 0, width: viewport.width, height: 72 },
        });
      } else {
        await page
          .locator(`${config.target} input[type=file]`)
          .first()
          .setInputFiles({
            name: 'meta-sovereign-desktop-linux-arm64-portable-1.2.3.AppImage',
            mimeType: 'application/octet-stream',
            buffer: Buffer.from('synthetic fixture file'),
          });
      }
      await page
        .locator(config.target)
        .first()
        .evaluate((element) => {
          element.scrollIntoView({ block: 'center', inline: 'start' });
          globalThis.scrollTo(0, globalThis.scrollY);
        });
      await page.screenshot({
        path: join(directory, `${config.name}-${phase}.png`),
      });
    }
    return layout;
  } finally {
    await page.close();
  }
};

const surfaces = [
  {
    name: 'download',
    fixture: desktopLandingFixture,
    path: '/download/',
    css: 'download.css',
    target: '[aria-labelledby=verify] .inputs',
    setup: (page) =>
      page.route('https://api.github.com/**', (route) =>
        route.fulfill({ json: [partialLandingRelease()] })
      ),
  },
  {
    name: 'settings',
    fixture: runnerApiFixture,
    path: '/#settings',
    css: 'app.css',
    target: '.scale-settings .media-limit:has([data-action=text-size-default])',
    setup: async (page) => {
      // Keep the synthetic event stream pending while recording reconnecting UI.
      await page.route('**/api/events?*', () => {});
      await page.addInitScript(
        ([key, version]) =>
          globalThis.localStorage.setItem(
            key,
            JSON.stringify({ off: true, v: version })
          ),
        [TUTORIAL_STORAGE_KEY, TUTORIAL_VERSION]
      );
    },
  },
];

if (directory) {
  await mkdir(directory, { recursive: true });
}
const browser = await webkit.launch();
try {
  for (const config of surfaces) {
    const fixture = await config.fixture();
    try {
      if (original) {
        const before = await capture(browser, fixture, config, 'before');
        assert.ok(before.width > viewport.width);
      }
      const after = await capture(browser, fixture, config, 'after');
      assert.equal(after.width, viewport.width);
    } finally {
      await fixture.close();
    }
  }
} finally {
  await browser.close();
}
