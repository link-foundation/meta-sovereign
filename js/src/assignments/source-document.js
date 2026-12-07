/** Serialized into an owned page: visible instruction text, never form values. */
export const readAssignmentSourceDocument = ({
  instructionPattern,
  maxLinks,
} = {}) => {
  const doc = globalThis.document;
  const excluded =
    'script,style,noscript,input,textarea,select,button,output,[contenteditable],[role="textbox"],[role="combobox"],.smart-captcha,[data-smartcaptcha],.g-recaptcha,.h-captcha,.cf-turnstile';
  const visible = (node) => {
    if (node.closest('[hidden],[inert],[aria-hidden="true"]')) {
      return false;
    }
    const style = globalThis.getComputedStyle(node);
    return (
      style.display !== 'none' &&
      style.visibility !== 'hidden' &&
      style.visibility !== 'collapse' &&
      node.getClientRects().length > 0
    );
  };
  const blocked =
    [
      ...doc.querySelectorAll(
        'input[data-qa="account-captcha-input"],input[name="captchaText"],[data-qa="captcha"]'
      ),
    ].some(visible) ||
    Boolean(
      doc.querySelector(
        'input[type="password"],.smart-captcha,[data-smartcaptcha],.g-recaptcha,.h-captcha,.cf-turnstile'
      )
    ) ||
    /\/(?:signin|login|challenge)(?:\/|$)/iu.test(globalThis.location.pathname);
  const result = {
    url: globalThis.location.href,
    title: '',
    text: '',
    complete: false,
    blocked,
    scope: 'visible-document-text',
  };
  if (blocked) {
    return result;
  }
  const supported =
    [
      'text/html',
      'text/plain',
      'text/markdown',
      'application/xhtml+xml',
    ].includes(doc.contentType) &&
    !doc.querySelector('canvas,embed,object,iframe');
  const root =
    doc.querySelector('article,[role="document"],main,pre') ?? doc.body;
  result.title = doc.title;
  result.complete = supported && Boolean(root);
  if (!result.complete) {
    return result;
  }
  const filter = globalThis.NodeFilter;
  const walker = doc.createTreeWalker(
    root,
    filter.SHOW_ELEMENT | filter.SHOW_TEXT,
    {
      acceptNode: (node) => {
        if (node.nodeType === 1) {
          return node.matches(excluded) || !visible(node)
            ? filter.FILTER_REJECT
            : filter.FILTER_ACCEPT;
        }
        return node.parentElement &&
          visible(node.parentElement) &&
          !node.parentElement.closest(excluded)
          ? filter.FILTER_ACCEPT
          : filter.FILTER_REJECT;
      },
    }
  );
  if (instructionPattern && doc.contentType === 'text/markdown') {
    result.markdown = true;
  }
  const anchors = instructionPattern && !result.markdown ? new Map() : null;
  const chunks = [];
  let length = 0;
  let count = 0;
  let visited = 0;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (++visited > 10000) {
      result.complete = false;
      break;
    }
    if (node.nodeType === 1) {
      continue;
    }
    if (++count > 2500) {
      result.complete = false;
      break;
    }
    const value = node.textContent.trim();
    if (!value) {
      continue;
    }
    length += value.length + 1;
    if (length > 30000) {
      result.complete = false;
      break;
    }
    chunks.push(value);
    if (anchors) {
      const anchor = node.parentElement.closest('a[href]');
      if (anchor && root.contains(anchor)) {
        anchors.set(
          anchor,
          `${anchors.get(anchor) ?? ''} ${value}`.trim().slice(0, 500)
        );
      }
    }
  }
  result.text = chunks.join('\n');
  if (anchors) {
    const instructions = new RegExp(instructionPattern, 'iu');
    const links = new Map();
    const base = new globalThis.URL(result.url);
    base.hash = '';
    for (const [anchor, label] of anchors) {
      if (
        !instructions.test(label) ||
        !globalThis.URL.canParse(anchor.href, base)
      ) {
        continue;
      }
      const url = new globalThis.URL(anchor.href, base);
      url.hash = '';
      if (
        ['http:', 'https:'].includes(url.protocol) &&
        !url.username &&
        !url.password &&
        url.href.length <= 4000 &&
        url.href !== base.href
      ) {
        links.set(url.href, { label, url: url.href });
      }
      if (links.size > maxLinks) {
        result.linksComplete = false;
        return result;
      }
    }
    result.instructionLinks = [...links.values()];
  }
  return result;
};
