#!/usr/bin/env node

// js/scripts/render-desktop-icon.mjs
//
// Render desktop/icon.svg into the Linux/macOS PNG and the Windows ICO.
// Run it after editing the SVG and commit the rendered icons. Packaging
// reads the images directly and does not need a browser to render them.
//
// Requires Playwright's Chromium (`npx playwright install chromium`).

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');
const SIZE = 1024;
const windowsSizes = [16, 24, 32, 48, 64, 128, 256];

const windowsIcon = (images) => {
  const directory = Buffer.alloc(6 + images.length * 16);
  directory.writeUInt16LE(1, 2);
  directory.writeUInt16LE(images.length, 4);
  let offset = directory.length;
  for (const [index, { size, png }] of images.entries()) {
    const entry = 6 + index * 16;
    // ICO uses zero to encode the 256-pixel dimension.
    directory[entry] = directory[entry + 1] = size % 256;
    directory.writeUInt16LE(1, entry + 4);
    directory.writeUInt16LE(32, entry + 6);
    directory.writeUInt32LE(png.length, entry + 8);
    directory.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  }
  return Buffer.concat([directory, ...images.map(({ png }) => png)]);
};

const { chromium } = await import('playwright');
const svg = await readFile(join(ROOT, 'desktop', 'icon.svg'), 'utf8');
const browser = await chromium.launch({ channel: 'chromium' });
try {
  const page = await browser.newPage({
    viewport: { width: SIZE, height: SIZE },
  });
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}svg{display:block;width:${SIZE}px;height:${SIZE}px}</style>${svg}`
  );
  const logo = page.locator('svg');
  await logo.screenshot({
    path: join(ROOT, 'desktop', 'icon.png'),
    omitBackground: true,
  });
  const images = [];
  for (const size of windowsSizes) {
    await logo.evaluate((element, size) => {
      element.style.width = `${size}px`;
      element.style.height = `${size}px`;
    }, size);
    images.push({ size, png: await logo.screenshot({ omitBackground: true }) });
  }
  await writeFile(join(ROOT, 'desktop', 'icon.ico'), windowsIcon(images));
  console.log('wrote desktop/icon.png and desktop/icon.ico');
} finally {
  await browser.close();
}
