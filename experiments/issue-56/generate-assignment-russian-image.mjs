import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { assignmentRussianImageText } from './assignment-image-fixture.mjs';

const browser = await chromium.launch({
  executablePath: process.env.E2E_EXECUTABLE_PATH,
});
try {
  const page = await browser.newPage();
  const image = await page.evaluate((text) => {
    const canvas = globalThis.document.createElement('canvas');
    canvas.width = 560;
    canvas.height = 140;
    const context = canvas.getContext('2d', { alpha: false });
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = 'black';
    context.font = '32px Liberation Sans, sans-serif';
    context.fillText(text, 20, 72);
    return canvas.toDataURL('image/png').split(',')[1];
  }, assignmentRussianImageText);
  await writeFile(
    new URL('./assignment-image-fixture-ru.png', import.meta.url),
    Buffer.from(image, 'base64')
  );
} finally {
  await browser.close();
}
