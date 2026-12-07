import assert from 'node:assert/strict';
import { join } from 'node:path';

const viewportWidths = () => ({
  scrollWidth: document.documentElement.scrollWidth,
  innerWidth: globalThis.innerWidth,
});

/** Shared review layout assertion using the actual viewport bounds. */
export const assertViewportFits = async (page, overflowTolerance = 0) => {
  const { scrollWidth, innerWidth } = await page.evaluate(viewportWidths);
  const fits = scrollWidth <= innerWidth + overflowTolerance;
  if (!fits && process.env.CI_VIEWPORT_DEBUG === '1') {
    console.log(
      '[review-overflow]',
      JSON.stringify(
        await page.evaluate(() => ({
          viewport: {
            innerWidth: globalThis.innerWidth,
            clientWidth: document.documentElement.clientWidth,
            scrollWidth: document.documentElement.scrollWidth,
            bodyScrollWidth: document.body.scrollWidth,
            visualWidth: globalThis.visualViewport?.width,
            devicePixelRatio: globalThis.devicePixelRatio,
            scrollX: globalThis.scrollX,
            lang: document.documentElement.lang,
          },
          elements: [...document.querySelectorAll('body *')]
            .slice(0, 5000)
            .flatMap((node) => {
              const { right: viewportRight, width } =
                node.getBoundingClientRect();
              const right = viewportRight + globalThis.scrollX;
              if (!width || right <= globalThis.innerWidth) {
                return [];
              }
              return [
                {
                  tag: node.localName,
                  className: node.getAttribute('class'),
                  action: node.getAttribute('data-action'),
                  parentClass: node.parentElement?.getAttribute('class'),
                  sectionClass:
                    node.parentElement?.parentElement?.getAttribute('class'),
                  right: Math.round(right),
                  width: Math.round(width),
                },
              ];
            })
            .slice(0, 16),
        }))
      )
    );
    if (process.env.E2E_ARTIFACT_DIR) {
      await page
        .screenshot({
          path: join(
            process.env.E2E_ARTIFACT_DIR,
            `viewport-overflow-${process.pid}-${Date.now()}.png`
          ),
          timeout: 3000,
        })
        .catch((error) => console.error('[review-overflow-image]', error));
    }
  }
  assert.ok(
    fits,
    `The page must fit the current viewport (${scrollWidth}px content, ${innerWidth}px viewport)`
  );
};

export const resizeAndAssertViewportFits = async (
  page,
  viewport,
  { overflowTolerance = 0 } = {}
) => {
  await page.setViewportSize(viewport);
  const debug = process.env.CI_VIEWPORT_DEBUG === '1';
  const before = debug ? await page.evaluate(viewportWidths) : undefined;
  // Measure after the viewport change has gone through a rendering update.
  await page.waitForFunction(
    async ({ width, height }) => {
      await new Promise((resolve) =>
        globalThis.requestAnimationFrame(() =>
          globalThis.requestAnimationFrame(resolve)
        )
      );
      return (
        globalThis.innerWidth === width && globalThis.innerHeight === height
      );
    },
    viewport,
    { timeout: 5000 }
  );
  if (debug) {
    console.log(
      '[review-viewport]',
      JSON.stringify({
        requested: viewport,
        before,
        after: await page.evaluate(viewportWidths),
      })
    );
  }
  await assertViewportFits(page, overflowTolerance);
};
