// Capture clicks before application handlers so picking a Send button cannot
// submit a draft. Tab still moves focus and Enter picks a focused control.
export const createPicker = (button, select) => {
  const doc = button.ownerDocument;
  const win = doc.defaultView;
  let controller;
  let highlighted;
  const highlight = (target) => {
    highlighted?.removeAttribute('data-inspected');
    highlighted = target;
    highlighted?.setAttribute('data-inspected', '');
  };
  const cancel = () => {
    controller?.abort();
    controller = null;
    highlight(null);
    button.textContent = 'Pick element';
    button.setAttribute('aria-pressed', 'false');
  };
  const intercept = (event) => {
    const target = event.target;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      cancel();
      button.focus();
      return;
    }
    if (
      !doc.body.contains(target) ||
      target === doc.body ||
      target.closest('[data-workspace-editor]')
    ) {
      return;
    }
    highlight(target);
    if (event.type === 'pointermove' || event.type === 'focusin') {
      return;
    }
    if (
      event.type === 'keydown' &&
      event.key !== 'Enter' &&
      event.key !== ' '
    ) {
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.type === 'click' || event.type === 'keydown') {
      cancel();
      select(target);
    }
  };
  button.onclick = () => {
    if (controller) {
      cancel();
      return;
    }
    highlight(null);
    controller = new win.AbortController();
    for (const type of [
      'pointermove',
      'pointerdown',
      'pointerup',
      'mousedown',
      'mouseup',
      'focusin',
      'keydown',
      'click',
    ]) {
      win.addEventListener(type, intercept, {
        capture: true,
        signal: controller.signal,
      });
    }
    button.textContent = 'Cancel picking';
    button.setAttribute('aria-pressed', 'true');
  };
  cancel();
  return { cancel, highlight };
};
