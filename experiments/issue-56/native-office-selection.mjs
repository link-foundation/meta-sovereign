import { strict as assert } from 'node:assert';
import { chromium, webkit } from 'playwright';

const browserType = process.env.E2E_BROWSER === 'webkit' ? webkit : chromium;
const browser = await browserType.launch({
  headless: true,
  executablePath:
    process.env.E2E_EXECUTABLE_PATH || browserType.executablePath(),
});
try {
  const page = await browser.newPage();
  for (const [presentation, interaction] of [
    ['dropdown', 'end'],
    ['dropdown', 'script'],
    ['listbox', 'arrow'],
  ]) {
    await page.setContent(`
      <label>Preferred office<select ${presentation === 'listbox' ? 'size="3"' : ''}>
        <option value="" selected>Choose one</option>
        ${presentation === 'listbox' ? '<option>Hybrid</option><option>Remote</option>' : '<option>Remote</option><option>Hybrid</option>'}
      </select></label>
      <script>
        globalThis.selectionEvents = [];
        for (const type of ['input', 'change']) {
          document.querySelector('select').addEventListener(type, (event) => {
            selectionEvents.push({ type, trusted: event.isTrusted });
          });
        }
      </script>`);
    const office = page.getByLabel('Preferred office');
    if (interaction === 'script') {
      await office.selectOption({ label: 'Hybrid' });
    } else {
      await office.press(interaction === 'end' ? 'End' : 'ArrowDown');
    }
    const value = await office.inputValue();
    const events = await page.evaluate(() => globalThis.selectionEvents);
    console.log(JSON.stringify({ presentation, interaction, value, events }));
    if (interaction === 'arrow') {
      assert.equal(value, 'Hybrid');
      assert(events.some(({ type, trusted }) => type === 'change' && trusted));
    }
  }
} finally {
  await browser.close();
}
