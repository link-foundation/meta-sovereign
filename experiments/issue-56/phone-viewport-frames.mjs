import assert from 'node:assert/strict';
import { webkit } from 'playwright';
import { resizeAndAssertViewportFits } from '../../js/tests/helpers/e2e-viewport.mjs';

const browser = await webkit.launch();
const desktop = { width: 1024, height: 768 };
const phone = { width: 390, height: 950 };
try {
  const page = await browser.newPage({ viewport: desktop });
  await page.setContent(`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
    <style>body{margin:0} main{width:800px} @media(max-width: 600px){main{width:100%}}</style>
    <main>Resize the same review from desktop to phone.</main>`);
  for (let visit = 0; visit < 6; visit += 1) {
    await page.setViewportSize(desktop);
    await page.evaluate(() => document.documentElement.scrollWidth);
    await page.setViewportSize(phone);
    const sizes = await page.evaluate(async () => {
      const read = () => ({
        viewport: globalThis.innerWidth,
        content: document.documentElement.scrollWidth,
        phoneRule: globalThis.matchMedia('(max-width: 600px)').matches,
      });
      const immediate = read();
      await new Promise((resolve) =>
        globalThis.requestAnimationFrame(() =>
          globalThis.requestAnimationFrame(resolve)
        )
      );
      return { immediate, painted: read() };
    });
    console.log(JSON.stringify(sizes));
    assert.deepEqual(sizes.painted, {
      viewport: phone.width,
      content: phone.width,
      phoneRule: true,
    });
  }
  await resizeAndAssertViewportFits(page, phone);
  await page.locator('main').evaluate((node) => (node.style.width = '800px'));
  await assert.rejects(
    resizeAndAssertViewportFits(page, phone),
    /800px content, 390px viewport/u
  );
  await page.locator('main').evaluate((node) => (node.style.width = '391px'));
  await assert.rejects(
    resizeAndAssertViewportFits(page, phone),
    /391px content, 390px viewport/u
  );
  await resizeAndAssertViewportFits(page, phone, { overflowTolerance: 1 });
  await page.locator('main').evaluate((node) => (node.style.width = '392px'));
  await assert.rejects(
    resizeAndAssertViewportFits(page, phone, { overflowTolerance: 1 }),
    /392px content, 390px viewport/u
  );
} finally {
  await browser.close();
}
