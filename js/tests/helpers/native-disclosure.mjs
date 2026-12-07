// Native keyboard activation stays bound to the summary during layout shifts.
export const openNativeDisclosure = async (card) => {
  const summary = card.locator(':scope > summary');
  await summary.waitFor({ state: 'visible' });
  const isOpen = await card.evaluate((node) => {
    globalThis.recordBrowserDisclosureCheck?.(node);
    return node.open;
  });
  if (isOpen) {
    return;
  }
  await summary.focus();
  if (!(await summary.evaluate((node) => node === document.activeElement))) {
    throw new Error('The disclosure summary did not receive native focus.');
  }
  await summary.press('Enter');
  if (!(await card.evaluate((node) => node.open))) {
    throw new Error('The native disclosure did not open.');
  }
};
