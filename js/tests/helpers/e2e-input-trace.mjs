// Bounded diagnostics for hosted input failures. Record control identity and
// value lengths, never input contents; the application diagnostics stay opt-in.
export const traceBrowserInputs = async (page, selector) => {
  const install = (controls) => {
    globalThis.metaSovereignDebug = true;
    globalThis.browserInputTrace = [];
    globalThis.browserInputControls = controls;
    const identities = new WeakMap();
    let next = 0;
    const identity = (target) => {
      if (!identities.has(target)) {
        identities.set(target, ++next);
      }
      return identities.get(target);
    };
    globalThis.browserInputIdentity = identity;
    const record = (event) => {
      const target = event.target?.closest?.(controls);
      if (!target) {
        return;
      }
      const trace = globalThis.browserInputTrace;
      trace.push({
        type: event.type,
        node: identity(target),
        tag: target.tagName,
        control: [...target.attributes]
          .filter((attribute) => attribute.name.startsWith('data-'))
          .map((attribute) => [attribute.name, attribute.value]),
        length: typeof target.value === 'string' ? target.value.length : null,
        renderedLength: target.defaultValue?.length ?? null,
        ...(target.type === 'checkbox' ? { checked: target.checked } : {}),
        focused: document.activeElement === target,
        disabled: target.matches(':disabled'),
        trusted: event.isTrusted,
        view: document.querySelector('main[data-view]')?.dataset.view,
      });
      if (trace.length > 60) {
        trace.shift();
      }
    };
    for (const type of [
      'pointerdown',
      'click',
      'focusin',
      'focusout',
      'beforeinput',
      'input',
      'change',
    ]) {
      globalThis.addEventListener(type, record, true);
    }
  };
  await page.addInitScript(install, selector);
  await page.evaluate(install, selector);
  page.on('console', (message) => {
    if (/^\[ms-debug\] (?:model-|question-|navigation-)/.test(message.text())) {
      console.log(`[browser-state] ${message.text()}`);
    }
  });
};

export const inputTrace = (page) =>
  page.evaluate(() => ({
    view: document.querySelector('main[data-view]')?.dataset.view,
    focused: document.hasFocus(),
    controls: globalThis.browserInputControls
      ? [...document.querySelectorAll(globalThis.browserInputControls)].map(
          (node) => ({
            node: globalThis.browserInputIdentity(node),
            tag: node.tagName,
            field:
              node.getAttribute('data-vacancy-field') ??
              node.getAttribute('data-cache-field') ??
              node.getAttribute('data-discovery-field') ??
              node.getAttribute('data-application-option'),
            length: node.value?.length ?? null,
            renderedLength: node.defaultValue?.length ?? null,
            renderedMatches: node.defaultValue === node.value,
            ...(node.type === 'checkbox' ? { checked: node.checked } : {}),
            focused: document.activeElement === node,
            disabled: node.matches(':disabled'),
          })
        )
      : undefined,
    events: globalThis.browserInputTrace,
    details: globalThis.browserDetailsTrace,
    questionPanel: (() => {
      const panel = document.querySelector('[data-question-controls]');
      return panel
        ? {
            open: panel.open,
            editorVisible: Boolean(
              panel.querySelector('[data-answer-rule]')?.getClientRects().length
            ),
          }
        : null;
    })(),
  }));

/** Native disclosure state only; bounded per document and used by fixtures. */
export const traceBrowserDetails = (page, selector) =>
  page.addInitScript((rootSelector) => {
    const nodes = new WeakMap();
    let next = 0;
    const trace = (globalThis.browserDetailsTrace = []);
    const record = (target, type, trusted = null) => {
      const root = target?.closest(rootSelector);
      if (!root) {
        return;
      }
      if (!nodes.has(target)) {
        nodes.set(target, ++next);
      }
      trace.push({
        type,
        node: nodes.get(target),
        trusted,
        root: target === root,
        open: target.open,
        rootOpen: root.open,
        summary: target
          .querySelector(':scope > summary')
          ?.textContent?.slice(0, 100),
      });
      if (trace.length > 60) {
        trace.shift();
      }
    };
    globalThis.recordBrowserDisclosureCheck = (target) =>
      record(target, 'check');
    for (const type of ['click', 'toggle']) {
      globalThis.addEventListener(
        type,
        (event) => {
          if (type !== 'click' || event.target?.closest?.('summary')) {
            record(event.target?.closest?.('details'), type, event.isTrusted);
          }
        },
        true
      );
    }
  }, selector);
