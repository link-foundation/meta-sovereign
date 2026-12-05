import assert from 'node:assert/strict';

/** Shared question review layout assertion; retain the actual viewport bounds. */
export const assertViewportFits = async (page) => {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: globalThis.innerWidth,
  }));
  assert.ok(
    scrollWidth <= innerWidth,
    `The review must fit the current viewport (${scrollWidth}px content, ${innerWidth}px viewport)`
  );
};
