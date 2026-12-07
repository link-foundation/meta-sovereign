// Optional preload for the isolated questions and CV browser fixtures.
import { webkit } from 'playwright';
import { loadPreviousModule } from './previous-module.mjs';

if (process.env.DISCLOSURE_RELOAD_PARENT === '1') {
  for (const file of [
    'js/tests/helpers/question-preview.mjs',
    'js/tests/helpers/e2e-cv-experience-review.mjs',
  ]) {
    loadPreviousModule('42631605', file);
  }
}

const installTrace = () => {
  const selector = '[data-question-controls], [data-experience-documents]';
  const trace = (event, details, target) => {
    console.log(
      '[disclosure-reload]',
      JSON.stringify({
        event,
        root: details?.matches(selector),
        open: details?.open,
        target: target?.tagName,
        scroll: Math.round(globalThis.scrollY),
      })
    );
  };
  globalThis.addEventListener('pageshow', (event) =>
    trace(event.persisted ? 'pageshow-restored' : 'pageshow')
  );
  for (const type of ['pointerdown', 'pointerup', 'click', 'toggle']) {
    globalThis.addEventListener(
      type,
      (event) => {
        const details = event.target?.closest?.('details');
        if (type !== 'toggle' || details?.closest(selector)) {
          trace(type, details, event.target);
        }
      },
      true
    );
  }
};

// Select one real click point, move the summary, then dispatch once. Run the
// same layout movement before native focus when the fixture uses the keyboard.
const shiftReloadSummary = async (control) => {
  if (!control.toString().includes('summary')) {
    return null;
  }
  const firstReloadOpening = await control.evaluate(
    (node) =>
      node.matches(
        '[data-question-controls] > summary, [data-experience-documents] > summary'
      ) &&
      !node.dataset.testShifted &&
      globalThis.performance.getEntriesByType('navigation')[0]?.type ===
        'reload'
  );
  if (!firstReloadOpening) {
    return null;
  }
  await control.scrollIntoViewIfNeeded();
  const box = await control.boundingBox();
  await control.evaluate((node) => {
    node.dataset.testShifted = 'true';
    node.style.transform = 'translateY(80px)';
    // Let WebKit apply the displacement before the probe dispatches input.
    return new Promise((resolve) => globalThis.requestAnimationFrame(resolve));
  });
  console.log('[disclosure-reload] shifted one reloaded summary 80px');
  return box;
};

const patched = new WeakSet();
const injectLayoutMovement = (page) => {
  const prototype = Object.getPrototypeOf(page.locator('summary'));
  if (patched.has(prototype)) {
    return;
  }
  patched.add(prototype);
  const { click, focus } = prototype;
  prototype.click = async function (...options) {
    const box = await shiftReloadSummary(this);
    if (box) {
      return this.page().mouse.click(
        box.x + box.width / 2,
        box.y + box.height / 2
      );
    }
    return click.apply(this, options);
  };
  prototype.focus = async function (...options) {
    await shiftReloadSummary(this);
    return focus.apply(this, options);
  };
};

const launch = webkit.launch.bind(webkit);
webkit.launch = async (...options) => {
  const browser = await launch(...options);
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (...options) => {
    const context = await newContext(...options);
    await context.addInitScript(installTrace);
    if (process.env.DISCLOSURE_RELOAD_SHIFT === '1') {
      context.on('page', injectLayoutMovement);
    }
    context.on('console', (message) => {
      if (message.text().startsWith('[disclosure-reload]')) {
        console.log(message.text());
      }
    });
    return context;
  };
  return browser;
};
