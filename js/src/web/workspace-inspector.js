import { getLocalStorage } from '../storage/local-storage.js';
import {
  componentSelector,
  elementSelector,
  fields,
  inspectorCss,
  patchRules,
  readRules,
  validSelector,
} from './workspace-inspector-model.js';
import { createPicker } from './workspace-inspector-picker.js';

const storageKey = 'metaSovereignElementStyles';

const add = (container, tag, text = '') => {
  const child = container.ownerDocument.createElement(tag);
  if (tag === 'button') {
    child.type = 'button';
  }
  child.textContent = text;
  container.append(child);
  return child;
};

const swatch = (value) => {
  const rgb = value.match(/^rgba?\((\d+), (\d+), (\d+)/);
  return rgb
    ? `#${rgb
        .slice(1)
        .map((part) => Number(part).toString(16).padStart(2, '0'))
        .join('')}`
    : '#000000';
};

const createFields = (container, change) => {
  const refresh = [];
  for (const [property, [name, min, max]] of Object.entries(fields)) {
    const row = add(container, 'div');
    const label = add(row, 'label', max ? `${name} (px)` : name);
    const input = add(label, Array.isArray(min) ? 'select' : 'input');
    const reset = add(row, 'button', 'Reset');
    reset.setAttribute('aria-label', `Reset ${name.toLowerCase()}`);
    if (Array.isArray(min)) {
      add(input, 'option', 'Default').value = '';
      for (const font of min) {
        add(input, 'option', font);
      }
    } else if (max) {
      input.type = 'number';
      input.min = min;
      input.max = max;
    } else {
      input.type = 'color';
    }
    input.oninput = () => {
      if (input.validity.valid) {
        const value = input.value;
        change(property, value ? (max ? `${value}px` : value) : null);
      }
    };
    reset.onclick = () => change(property, null);
    refresh.push((styles, current) => {
      const computed = current?.getPropertyValue(property) ?? '';
      const value = styles[property];
      reset.disabled = value === undefined;
      if (input !== input.ownerDocument.activeElement) {
        input.value = max
          ? (value?.slice(0, -2) ?? '')
          : (value ?? (min ? '' : swatch(computed)));
      }
      input.placeholder = computed || 'Default';
      input.title = computed;
    });
  }
  return (styles, target) => {
    const computed =
      target && target.ownerDocument.defaultView.getComputedStyle(target);
    refresh.forEach((update) => update(styles, computed));
  };
};

export const mountWorkspaceInspector = (host) => {
  const doc = host.ownerDocument;
  const storage = getLocalStorage(doc.defaultView);
  const sheet = new doc.defaultView.CSSStyleSheet();
  let rules = readRules(storage, storageKey);
  sheet.replaceSync(inspectorCss(rules));
  doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
  let selector = null;
  const panel = add(host, 'div');
  panel.className = 'workspace-inspector';
  const pick = add(panel, 'button');
  add(
    panel,
    'p',
    'Pick a target or focus it and press Enter. Escape cancels. Edits apply immediately. Repeated items follow their position.'
  );
  const path = add(panel, 'select');
  path.setAttribute('aria-label', 'Element or containing panel');
  const scope = add(panel, 'select');
  scope.setAttribute('aria-label', 'Style scope');
  add(scope, 'option', 'This element').value = 'element';
  add(scope, 'option', 'Matching components in all views').value = 'component';
  const form = add(panel, 'div');
  form.className = 'workspace-inspector-fields';
  const refresh = createFields(form, (key, value) =>
    apply(selector, { [key]: value })
  );
  const reset = add(panel, 'button', 'Reset target');
  const clear = add(panel, 'button', 'Reset all element styles');
  const undo = add(panel, 'button', 'Undo reset');
  let beforeReset;
  undo.hidden = true;
  const status = add(panel, 'p');
  status.setAttribute('role', 'status');
  const render = () => {
    path.hidden = scope.hidden = form.hidden = reset.hidden = !selector;
    reset.disabled = !rules[selector];
    clear.disabled = !Object.keys(rules).length;
    if (selector) {
      refresh(rules[selector] ?? {}, doc.querySelector(path.value));
    }
  };
  const commit = (next, resetting = false) => {
    beforeReset = resetting ? rules : null;
    undo.hidden = !beforeReset;
    sheet.replaceSync(inspectorCss(next));
    rules = next;
    render();
    try {
      if (storage) {
        storage.setItem(storageKey, JSON.stringify(rules));
        status.textContent = 'Saved on this device.';
        return;
      }
    } catch {
      // A full or inaccessible store must not disable live editing.
    }
    status.textContent = 'Storage unavailable. Changes apply until reload.';
  };
  const apply = (target, patch) => {
    const next = patchRules(rules, target, patch);
    if (!next) {
      return false;
    }
    commit(next);
    return true;
  };
  reset.onclick = () => {
    const next = { ...rules };
    delete next[selector];
    commit(next, true);
  };
  clear.onclick = () => commit({}, true);
  undo.onclick = () => commit(beforeReset);
  const choose = () => {
    const option = path.selectedOptions[0];
    selector =
      scope.value === 'element' ? option.value : option.dataset.component;
    picker.highlight(doc.querySelector(option.value));
    status.textContent =
      scope.value === 'component'
        ? `Editing all ${selector.slice(5)} components.`
        : '';
    render();
  };
  path.onchange = scope.onchange = choose;
  const picker = createPicker(pick, (target) => {
    path.replaceChildren();
    const segments = elementSelector(target).split(' > ');
    for (
      let node = target;
      node && node !== doc.body;
      node = node.parentElement
    ) {
      const local = segments.join(' > ');
      const label = segments.pop();
      if (validSelector(local)) {
        const option = add(path, 'option', label);
        option.value = local;
        option.dataset.component = componentSelector(node);
      }
    }
    if (path.options.length) {
      scope.value = 'element';
      choose();
      path.focus();
    }
  });
  render();
  return {
    cancel: picker.cancel,
    selection: () => selector,
    selectedStyles: () => rules[selector],
    apply,
    destroy: () => {
      picker.cancel();
      panel.remove();
      doc.adoptedStyleSheets = doc.adoptedStyleSheets.filter(
        (item) => item !== sheet
      );
    },
  };
};
