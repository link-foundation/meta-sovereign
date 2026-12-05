import assert from 'node:assert/strict';

export default async function checkLayout(page, html, screenshot) {
  await page.setViewportSize({ width: 402, height: 874 });
  await page.setContent(html);
  const buttons = await page.evaluate(() => {
    // The failed hosted run exposed a 102-point system area over the WebView.
    const systemArea = document.createElement('div');
    systemArea.textContent = 'Simulated iOS system area';
    systemArea.style.cssText =
      'position:fixed;inset:0 0 auto;height:102px;z-index:1;' +
      'background:#dae4ee;display:grid;place-items:center';
    document.body.append(systemArea);
    return [...document.querySelectorAll('button')].map((button) => {
      const { x, y, width, height } = button.getBoundingClientRect();
      return {
        id: button.id,
        top: y,
        reachable:
          document.elementFromPoint(x + width / 2, y + height / 2) === button,
      };
    });
  });
  if (screenshot) {
    await page.screenshot({ path: screenshot });
  }
  assert.ok(
    buttons.length === 3 && buttons.every(({ reachable }) => reachable),
    JSON.stringify(buttons)
  );
  return buttons;
}
