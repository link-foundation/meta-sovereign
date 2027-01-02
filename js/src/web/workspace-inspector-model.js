// Keep the persisted language small. Neither arbitrary CSS nor selectors read
// from storage or an instruction are passed through to the browser.
export const fields = {
  padding: ['Padding', 0, 96],
  margin: ['Margin', -48, 96],
  gap: ['Gap', 0, 96],
  'border-radius': ['Corner radius', 0, 96],
  'font-size': ['Text size', 8, 72],
  'font-family': [
    'Typeface',
    ['system-ui', 'sans-serif', 'serif', 'monospace'],
  ],
  color: ['Text'],
  'background-color': ['Background'],
  'border-color': ['Border'],
};

export const validStyle = (property, value) => {
  if (!Object.hasOwn(fields, property) || typeof value !== 'string') {
    return false;
  }
  const [, min, max] = fields[property];
  if (Array.isArray(min)) {
    return min.includes(value);
  }
  if (min === undefined) {
    return /^#[0-9a-f]{6}$/i.test(value);
  }
  const size = Number.parseInt(value, 10);
  return value === `${size}px` && size >= min && size <= max;
};

const word = /^[a-zA-Z_][\w-]*$/;
const segment =
  /^[a-zA-Z][\w-]*(?:\.[a-zA-Z_][\w-]*)?(?:\[data-view="[\w-]+"\])?(?::nth-of-type\([1-9]\d*\))?$/;

export const validSelector = (selector) => {
  if (typeof selector !== 'string' || selector.length > 4096) {
    return false;
  }
  if (selector.startsWith('body > ')) {
    return selector
      .slice(7)
      .split(' > ')
      .every((part) => segment.test(part));
  }
  return selector.startsWith('body ') && segment.test(selector.slice(5));
};

const transient = new Set([
  'active',
  'selected',
  'focused',
  'disabled',
  'open',
]);
const component = (node) => {
  const name = [...node.classList].find(
    (token) => word.test(token) && !transient.has(token)
  );
  return name ? `${node.localName}.${name}` : node.localName;
};

export const componentSelector = (node) => `body ${component(node)}`;

// Never persist message text, contact identifiers or arbitrary data attributes.
// Repeated rows refer to a slot in the view, even if their content changes.
export const elementSelector = (node) => {
  const path = [];
  for (let el = node; el && el.localName !== 'body'; el = el.parentElement) {
    const view = el.getAttribute('data-view');
    let part = component(el);
    if (view && word.test(view)) {
      part += `[data-view="${view}"]`;
    }
    const siblings = [...el.parentElement.children].filter(
      (other) => other.localName === el.localName
    );
    if (
      el.matches('[data-row], [data-message], [data-chat], [data-chat-row]') ||
      siblings.some((other) => other !== el && other.matches(part))
    ) {
      part += `:nth-of-type(${siblings.indexOf(el) + 1})`;
    }
    path.unshift(part);
  }
  return `body > ${path.join(' > ')}`;
};

export const patchRules = (rules, selector, patch) => {
  if (!validSelector(selector) || !patch || typeof patch !== 'object') {
    return null;
  }
  const next = { ...rules[selector] };
  for (const [key, value] of Object.entries(patch)) {
    if (value === null && Object.hasOwn(fields, key)) {
      delete next[key];
    } else if (validStyle(key, value)) {
      next[key] = value;
    } else {
      return null;
    }
  }
  const result = { ...rules };
  if (Object.keys(next).length) {
    result[selector] = next;
  } else {
    delete result[selector];
  }
  return result;
};

export const readRules = (storage, key) => {
  try {
    const parsed = JSON.parse(storage?.getItem(key) || '{}');
    const rules = {};
    for (const [selector, patch] of Object.entries(parsed)) {
      const checked = patchRules({}, selector, patch);
      if (checked) {
        Object.assign(rules, checked);
      }
    }
    return rules;
  } catch {
    return {};
  }
};

export const inspectorCss = (rules) =>
  Object.entries(rules)
    .map(([selector, styles]) => {
      const declarations = Object.entries(styles)
        .map(([key, value]) => `${key}:${value} !important;`)
        .join('');
      // The editor and launcher must remain usable after any change.
      const scoped = selector.startsWith('body > ')
        ? selector
        : `:where(body) ${selector.slice(5)}`;
      return `${scoped}:not([data-workspace-editor], [data-workspace-editor] *){${declarations}}`;
    })
    .join('\n');
