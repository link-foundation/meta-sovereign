// A plain-text suffix survives providers without custom fields. Its only
// authority is to suggest a quote from the visible conversation. Never use
// it as a provider id, outbox key, sender identity or delivery receipt.
const FOOTER =
  /^\[meta-sovereign\/1 ([a-f0-9]{20})(?: reply ([a-f0-9]{20}))?\]$/;

export const readAppMessage = (body) => {
  if (typeof body !== 'string' || !body.includes('[meta-sovereign/1 ')) {
    return null;
  }
  const end = body.trimEnd();
  const split = end.lastIndexOf('\n');
  if (split < 1 || end.length - split > 68) {
    return null;
  }
  const match = FOOTER.exec(end.slice(split + 1));
  const text = end.slice(0, split).trimEnd();
  if (!match || !text || match[1] === match[2]) {
    return null;
  }
  return { text, id: match[1], parent: match[2] ?? null };
};

export const writeAppMessage = (text, replyBody) => {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(10));
  const id = Array.from(bytes, (n) => n.toString(16).padStart(2, '0')).join('');
  const parent = readAppMessage(replyBody)?.id;
  return `${text}\n\n[meta-sovereign/1 ${id}${parent ? ` reply ${parent}` : ''}]`;
};

// Index once per visible stream. Copied or repeated ids are ambiguous.
export const appMessageIndex = (shown) => {
  const index = new Map();
  for (const message of shown) {
    const app = readAppMessage(message.body);
    if (app && !message.hidden && !message.deleted) {
      index.set(app.id, index.has(app.id) ? null : message);
    }
  }
  return index;
};
