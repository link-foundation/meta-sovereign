import { createRovingTabindex } from '@link-foundation/ui-components/a11y';

const navigationKeys = new Set(['ArrowLeft', 'ArrowRight', 'Home', 'End']);

// React owns selection and the tab stops. Start each navigation from the
// focused tab, then dispatch the same action that a pointer click would.
export const onTabListKeyDown = (event) => {
  if (
    event.defaultPrevented ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    !navigationKeys.has(event.key)
  ) {
    return;
  }
  const { currentTarget, target } = event;
  const tabs = [...currentTarget.querySelectorAll(':scope > [role="tab"]')];
  const initial = tabs.indexOf(target);
  if (initial !== -1) {
    createRovingTabindex(tabs, {
      initial,
      rtl: globalThis.getComputedStyle(currentTarget).direction === 'rtl',
      onChange: (_index, tab) => tab.click(),
    }).handleKeyDown(event);
  }
};
