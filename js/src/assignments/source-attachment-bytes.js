import { DOCX_ATTACHMENT_LIMIT, DOCX_ATTACHMENT_TYPE } from './source-docx.js';
import { ASSIGNMENT_IMAGE_LIMITS } from './source-image.js';
import { traceAssignmentSource as trace } from './source-trace.js';

export const ASSIGNMENT_ATTACHMENT_LIMITS = {
  'application/pdf': 2 * 1024 * 1024,
  [DOCX_ATTACHMENT_TYPE]: DOCX_ATTACHMENT_LIMIT,
  'text/plain': 96 * 1024,
  'text/markdown': 96 * 1024,
  ...ASSIGNMENT_IMAGE_LIMITS,
};

export const assignmentAttachmentType = (headers) =>
  headers['content-type']?.split(';', 1)[0].trim().toLowerCase();

const readAttachmentResponse = async ({ url, token, limits }) => {
  if (globalThis.document.title !== token) {
    return null;
  }
  const response = await fetch(url, {
    method: 'GET',
    mode: 'same-origin',
    credentials: 'same-origin',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
  });
  if (!response.body) {
    return null;
  }
  const reader = response.body.getReader();
  try {
    const [media, ...parameters] = (response.headers.get('content-type') ?? '')
      .toLowerCase()
      .split(';');
    const type = media.trim();
    const maxBytes = Object.hasOwn(limits, type) ? limits[type] : 0;
    const compatibleText = () =>
      parameters
        .map((parameter) => parameter.trim())
        .every(
          (parameter) =>
            !/^charset\s*=/u.test(parameter) ||
            /^charset\s*=\s*(?:utf-8|"utf-8")$/u.test(parameter)
        );
    const readable = () =>
      response.status === 200 &&
      response.url === url &&
      maxBytes > 0 &&
      (!type.startsWith('text/') || compatibleText()) &&
      !(Number(response.headers.get('content-length')) > maxBytes) &&
      !response.headers.has('content-range');
    if (!readable()) {
      return null;
    }
    const chunks = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      total += value.byteLength;
      if (total > maxBytes) {
        return null;
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    let binary = '';
    for (let index = 0; index < total; index += 8192) {
      binary += String.fromCharCode(...bytes.subarray(index, index + 8192));
    }
    return { type, base64: globalThis.btoa(binary) };
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
};

/** Fetch the observed attachment in its profile without retaining a download. */
export const readAssignmentAttachmentBytes = async (
  session,
  url,
  check,
  limits
) => {
  const context = session.page.context();
  trace('attachment-reader-open-started');
  const page = await context.newPage();
  trace('attachment-reader-open-finished');
  const token = globalThis.crypto.randomUUID();
  const marker = new URL(`/${token}`, url).href;
  let fulfilled = false;
  try {
    check();
    await page.route(
      (requestUrl) => requestUrl.href === marker,
      async (route) => {
        // Unique inert same-origin document. Its GET is fulfilled locally.
        await route.fulfill({
          contentType: 'text/html; charset=utf-8',
          headers: {
            'cache-control': 'no-store',
            'content-security-policy': "default-src 'none'; connect-src 'self'",
          },
          body: `<title>${token}</title>`,
        });
        fulfilled = true;
      }
    );
    await page.goto(marker, { waitUntil: 'domcontentloaded', timeout: 10000 });
    trace('attachment-marker-loaded', { fulfilled });
    check();
    if (!fulfilled || page.url() !== marker) {
      return null;
    }
    trace('attachment-fetch-started');
    const data = await page.evaluate(readAttachmentResponse, {
      url,
      token,
      limits,
    });
    trace('attachment-fetch-finished', { readable: Boolean(data) });
    return data
      ? { type: data.type, bytes: Uint8Array.fromBase64(data.base64) }
      : null;
  } finally {
    trace('attachment-reader-close-started');
    await page.close();
    trace('attachment-reader-close-finished');
  }
};
