/** Runs in the native page; allowlisted public CV editor fields only. */
export const readCvEditorDocument = ({
  html,
  url: savedUrl,
  editorAnchor = false,
} = {}) => {
  const saved = typeof html === 'string';
  const doc = saved
    ? new globalThis.DOMParser().parseFromString(html, 'text/html')
    : globalThis.document;
  if (!saved && doc.readyState === 'loading') {
    return { kind: 'unavailable' };
  }
  const visible = (node) =>
    Boolean(
      node &&
      (saved || node.getClientRects().length) &&
      !node.closest('[hidden],[inert],[aria-hidden="true"],[type="hidden"]') &&
      (saved ||
        !['hidden', 'collapse'].includes(
          globalThis.getComputedStyle(node).visibility
        ))
    );
  if (verificationActive()) {
    return { kind: 'unavailable', challenge: true };
  }
  const unique = (selector) => {
    const nodes = [...doc.querySelectorAll(selector)].filter(visible);
    return nodes.length === 1 ? nodes[0] : null;
  };
  const value = (selector) => unique(selector)?.value ?? '';
  const about = unique('textarea[data-qa="resume-editor-about"]');
  const position = unique('input[name="position"]');
  if (about && position) {
    return { kind: 'unavailable' };
  }
  if (!about && !position) {
    return null;
  }
  const url = new URL(saved ? savedUrl : globalThis.location.href);
  if (saved && !completeWorkplace()) {
    return { kind: 'unavailable' };
  }
  if (about) {
    return {
      kind: 'about',
      url: url.href,
      hash: url.pathname.match(
        /^\/resume\/(?:edit\/)?([a-zA-Z\d_-]+)(?:\/|$)/u
      )?.[1],
      about: about.value,
      ...(editorAnchor && { anchor: about }),
    };
  }
  if (editorAnchor) {
    return completeWorkplace()
      ? { ...workplaceIdentity(), anchor: position }
      : null;
  }
  return readWorkplace();
  function verificationActive() {
    return (
      [
        ...doc.querySelectorAll(
          'input[data-qa="account-captcha-input"],input[name="captchaText"],input[name*="captcha"],.smart-captcha,[data-smartcaptcha],[data-qa="captcha"],.g-recaptcha,.h-captcha,.cf-turnstile'
        ),
      ].some(visible) || doc.querySelector('[data-qa="account-login-form"]')
    );
  }
  function completeWorkplace() {
    const required = [
      'input[name="company"]',
      '[data-qa="resume-editor-experience-description-input"]',
      '[data-qa="resume-editor-experience-start-year-input"]',
      '[data-qa="resume-editor-experience-start-month-input"] [data-qa="trigger-values-wrapper"]',
      'input[type="checkbox"][data-qa="resume-editor-experience-present-checkbox"]',
    ];
    const resumes = [
      ...doc.querySelectorAll('[data-qa^="profile-resumes-list-checkbox-"]'),
    ];
    const checkbox = (node) => {
      const inputs = node.matches('input')
        ? [node]
        : [...node.querySelectorAll('input')];
      return inputs.length === 1 && inputs[0].type === 'checkbox';
    };
    return (
      position &&
      !about &&
      required.every((selector) => unique(selector)) &&
      resumes.length > 0 &&
      resumes.length <= 100 &&
      resumes.every((node) => visible(node) && checkbox(node))
    );
  }
  function workplaceIdentity() {
    return {
      kind: 'workplace',
      url: url.href,
      recordId:
        url.pathname.match(/^\/profile\/edit\/experience\/(\d+)\/?$/u)?.[1] ??
        null,
      resumes: [
        ...doc.querySelectorAll('[data-qa^="profile-resumes-list-checkbox-"]'),
      ]
        .filter(visible)
        .map((node) => ({
          hash: node
            .getAttribute('data-qa')
            .slice('profile-resumes-list-checkbox-'.length),
          checked: Boolean(
            (node.matches('input') ? node : node.querySelector('input'))
              ?.checked
          ),
        })),
    };
  }
  function readWorkplace() {
    const month = (part) =>
      unique(
        `[data-qa="resume-editor-experience-${part}-month-input"] [data-qa="trigger-values-wrapper"]`
      )?.textContent.trim() ?? '';
    const area = unique('[data-qa="resume-editor-experience-area-input"]');
    const industries = [
      ...doc.querySelectorAll('[data-qa="trigger-root"]'),
    ].filter(
      (node) =>
        visible(node) &&
        /field of activity|сфера деятельности/iu.test(node.textContent)
    );
    const industry = industries.length === 1 ? industries[0] : null;
    return {
      ...workplaceIdentity(),
      locale: doc.documentElement.lang,
      company: value('input[name="company"]'),
      position: position.value,
      description: value(
        '[data-qa="resume-editor-experience-description-input"]'
      ),
      start: `${month('start')} ${value('[data-qa="resume-editor-experience-start-year-input"]')}`,
      end: `${month('end')} ${value('[data-qa="resume-editor-experience-end-year-input"]')}`,
      current: Boolean(
        unique('[data-qa="resume-editor-experience-present-checkbox"]')?.checked
      ),
      metadataEditable: Boolean(area),
      area: (
        area?.querySelector('[data-qa="trigger-values-wrapper"]')
          ?.textContent ??
        area?.querySelector('input')?.value ??
        ''
      ).trim(),
      website: value('[data-qa="resume-editor-experience-company-url-input"]'),
      industryText:
        industry
          ?.querySelector('[data-qa="trigger-values-wrapper"]')
          ?.textContent.trim() ?? null,
    };
  }
};

/** Passive listeners. No event is synthesized, blocked, or treated as a receipt. */
export const observeCvEditorDocument = (
  read,
  binding,
  identityKey,
  readList,
  arrival
) => {
  const { document: doc } = globalThis;
  const key = `__cv_observer_${binding}`;
  if (globalThis[key]) {
    return;
  }
  const deliver = (value) => {
    try {
      const bounded =
        JSON.stringify(value).length <= 128 * 1024
          ? value
          : { event: 'overflow' };
      return globalThis[binding](bounded).catch(() => {});
    } catch {
      /* A disappearing document has no capture authority. */
    }
  };
  let editor;
  let pendingCreation =
    arrival &&
    globalThis.location.href === arrival.target &&
    doc.referrer === arrival.source &&
    globalThis.performance.getEntriesByType('navigation')[0]?.type ===
      'navigate'
      ? {
          ids: arrival.ids,
          deadline: globalThis.performance.now() + arrival.remaining,
        }
      : undefined;
  const inspectEditor = () => {
    const prior = editor;
    const visible = read({ editorAnchor: true });
    if (visible?.anchor) {
      const { anchor, ...form } = visible;
      if (
        (form.kind === 'workplace' &&
          !/^\/profile\/edit\/experience(?:\/\d+)?\/?$/u.test(
            globalThis.location.pathname
          )) ||
        (form.kind === 'about' && (!identityKey || !form.hash))
      ) {
        return;
      }
      const roster = JSON.stringify(
        form.resumes?.map(({ hash }) => hash).sort()
      );
      if (
        prior?.anchor === anchor &&
        prior.form.url === form.url &&
        prior.roster === roster
      ) {
        return;
      }
      const formId = globalThis.crypto.randomUUID();
      const entry = {
        anchor,
        form,
        roster,
        formId,
        ready: false,
        attempted: false,
      };
      editor = entry;
      const observedList = pendingCreation;
      pendingCreation = undefined;
      const idsBeforeAdd =
        form.kind === 'workplace' &&
        form.recordId === null &&
        observedList &&
        globalThis.performance.now() < observedList.deadline
          ? observedList.ids
          : undefined;
      return deliver({
        event: `${form.kind}-opened`,
        form,
        formId,
        idsBeforeAdd,
      })?.then((ready) => {
        if (editor === entry && !entry.attempted) {
          entry.ready = ready === true;
        }
      });
    }
    if (prior) {
      editor = undefined;
      return deliver({
        event: `${prior.form.kind}-closed`,
        formId: prior.formId,
      });
    }
  };
  let frame;
  const schedule = () => {
    frame ??= globalThis.requestAnimationFrame(() => {
      frame = undefined;
      void inspectEditor();
    });
  };
  const mutations = new globalThis.MutationObserver(schedule);
  mutations.observe(doc.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: [
      'class',
      'style',
      'hidden',
      'inert',
      'aria-hidden',
      'data-qa',
      'name',
      'type',
    ],
  });
  const navigation = () => {
    clearCreation();
    schedule();
  };
  const clearCreation = () => {
    if (pendingCreation?.handoff) {
      void deliver({ event: 'workplace-creation-dismissed' });
    }
    pendingCreation = undefined;
  };
  globalThis.addEventListener('popstate', navigation, { passive: true });
  const click = (event) => {
    if (!event.isTrusted) {
      return;
    }
    const add = event.target?.closest?.('[data-qa="list-add"]');
    clearCreation();
    if (readList && add) {
      const ids = readList(undefined, add);
      if (ids) {
        const target =
          add.matches('a[href]:not([download])') &&
          event.button === 0 &&
          !event.altKey &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.shiftKey &&
          ['', '_self'].includes(
            (
              add.target ||
              doc.querySelector('base[target]')?.target ||
              ''
            ).toLowerCase()
          )
            ? add.href
            : null;
        pendingCreation = {
          ids,
          deadline: globalThis.performance.now() + 15000,
          handoff: Boolean(target),
        };
        if (target) {
          void deliver({
            event: 'workplace-creation-started',
            source: globalThis.location.href,
            target,
            ids,
          });
        }
      }
      return;
    }
    const button = event.target?.closest?.(
      '[data-qa="resume-partial-edit-save"],[data-qa="profile-layout-save-button"],[data-qa="resume-partial-edit-cancel"],[data-qa="profile-layout-cancel-button"]'
    );
    if (
      !button ||
      button.disabled ||
      (button.getAttribute('data-qa').startsWith('profile-layout') &&
        button.closest('[role="dialog"]'))
    ) {
      return;
    }
    const form = read();
    if (form) {
      const cancel = /cancel/u.test(button.getAttribute('data-qa'));
      if (
        identityKey &&
        form.kind === 'about' &&
        !button.matches(
          cancel
            ? '[data-qa="resume-partial-edit-cancel"]'
            : '[data-qa="resume-partial-edit-save"]'
        )
      ) {
        return;
      }
      void inspectEditor();
      const ownerAnchor = globalThis[identityKey]?.identity;
      const exact =
        !identityKey ||
        (ownerAnchor?.isConnected &&
          (form.kind === 'about'
            ? editor?.anchor === ownerAnchor
            : ownerAnchor === doc.querySelector('input[name="company"]')));
      const formId =
        exact && editor?.ready && !editor.attempted ? editor.formId : undefined;
      if (editor) {
        editor.attempted = true;
      }
      void deliver({
        event: cancel ? 'cancel' : 'save',
        form,
        formId,
      });
    }
  };
  const edited = (event) => {
    if (event.isTrusted && read()) {
      if (editor?.attempted) {
        editor = undefined;
        void inspectEditor();
      }
      void deliver({ event: 'edit' });
    }
  };
  doc.addEventListener('click', click, { capture: true, passive: true });
  for (const name of ['input', 'change']) {
    doc.addEventListener(name, edited, { capture: true, passive: true });
  }
  globalThis[key] = () => {
    mutations.disconnect();
    globalThis.cancelAnimationFrame(frame);
    globalThis.removeEventListener('popstate', navigation);
    doc.removeEventListener('click', click, true);
    for (const name of ['input', 'change']) {
      doc.removeEventListener(name, edited, true);
    }
    delete globalThis[key];
  };
  return inspectEditor();
};
/** Also used when checking a native CV page before leaving it. */
export const cvDraftSelectors = {
  known: [
    'input[name="position"]',
    'input[name="company"]',
    'textarea[data-qa="resume-editor-about"]',
    '[data-qa="resume-partial-edit-save"]',
    '[data-qa="profile-layout-save-button"]',
  ].join(','),
  editable: [
    'main form input:not([type="hidden"],[type="search"],[type="button"],[type="submit"],[type="reset"],[type="image"])',
    'main form select',
    'main textarea',
    'main [contenteditable]:not([contenteditable="false"])',
  ]
    .map(
      (selector) =>
        `${selector}:not(:disabled,[readonly],[aria-readonly="true"])`
    )
    .join(','),
};
