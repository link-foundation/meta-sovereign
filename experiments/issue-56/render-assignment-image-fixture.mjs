import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import {
  assignmentImageFixture,
  assignmentImageText,
  assignmentPhotoFixture,
} from './assignment-image-fixture.mjs';

const browser = await chromium.launch({
  executablePath: process.env.E2E_EXECUTABLE_PATH,
});
try {
  const page = await browser.newPage({ viewport: { width: 420, height: 190 } });
  await page.setContent(`<!doctype html><html lang="en"><title>Assignment fixture</title>
  <main style="padding:16px;font:18px/1.5 sans-serif;max-width:380px;color:#172222">
  <h1 style="font-size:23px;margin:0 0 12px">Warehouse assignment</h1>
  <p style="margin:0">${assignmentImageText}</p></main>`);
  await page.screenshot({ path: fileURLToPath(assignmentImageFixture) });
  await page.screenshot({
    path: fileURLToPath(assignmentPhotoFixture),
    quality: 90,
  });
} finally {
  await browser.close();
}
