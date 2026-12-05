import {
  ASSIGNMENT_ATTACHMENT_LIMITS,
  assignmentAttachmentType,
  readAssignmentAttachmentBytes,
} from './source-attachment-bytes.js';
import { parseAssignmentPdf } from './source-pdf.js';
import { traceAssignmentSource as trace } from './source-trace.js';
import { DOCX_ATTACHMENT_TYPE, parseAssignmentDocx } from './source-docx.js';
import {
  inspectAssignmentImage,
  isAssignmentImageType,
} from './source-image.js';
import {
  DOCX_ASSIGNMENT_SCOPE,
  PDF_ASSIGNMENT_SCOPE,
  TEXT_ATTACHMENT_SCOPE,
} from './source.js';
import {
  assignmentFailure,
  assignmentSourceUrl,
  assignmentText,
} from './validation.js';

const pdf = 'application/pdf';

const parseAttachment = async ({ type, bytes }, signal, url) => {
  if (type === pdf) {
    const result = await parseAssignmentPdf(bytes, signal, url);
    if (result?.pdfSha256) {
      return result;
    }
    return {
      ...result,
      scope: PDF_ASSIGNMENT_SCOPE,
    };
  }
  if (type === DOCX_ATTACHMENT_TYPE) {
    return { ...parseAssignmentDocx(bytes, url), scope: DOCX_ASSIGNMENT_SCOPE };
  }
  return {
    text: new TextDecoder('utf-8', { fatal: true }).decode(bytes),
    scope: TEXT_ATTACHMENT_SCOPE,
  };
};

const observedAttachment = (response, downloadUrl) => {
  const url = response?.url?.();
  const headers = response?.headers?.() ?? {};
  const type = assignmentAttachmentType(headers);
  const attachment = /^attachment(?:\s*;|\s*$)/i.test(
    headers['content-disposition'] ?? ''
  );
  const limits = ASSIGNMENT_ATTACHMENT_LIMITS;
  if (
    response?.status() === 200 &&
    Object.hasOwn(limits, type) &&
    (type === pdf ||
      isAssignmentImageType(type) ||
      downloadUrl === url ||
      attachment)
  ) {
    return { url, limits: { [type]: limits[type] } };
  }
  // Some engines report the download while the response event still refers
  // to the redirect. In that case the download itself supplies the final URL.
  if (downloadUrl && downloadUrl !== url) {
    return { url: downloadUrl, limits };
  }
  return null;
};

/** Match a successful main-frame response or the exact owned download event. */
export const readAssignmentAttachment = async ({
  session,
  response,
  downloadUrl,
  signal,
  check,
  preview,
}) => {
  const observed = observedAttachment(response, downloadUrl);
  if (!observed) {
    return undefined;
  }
  trace('attachment-observed', { download: Boolean(downloadUrl) });
  try {
    const url = assignmentSourceUrl(observed.url);
    const file = await readAssignmentAttachmentBytes(
      session,
      url,
      check,
      observed.limits
    );
    if (file) {
      trace('attachment-parsing-started', { type: file.type });
      if (isAssignmentImageType(file.type)) {
        const image = await inspectAssignmentImage(file.bytes, file.type);
        trace('attachment-parsing-finished');
        return {
          url,
          image,
          ...(preview && { preview: file.bytes.toBase64() }),
        };
      }
      const {
        text,
        scope,
        bytes,
        type,
        pdfSha256,
        parts,
        docxSha256,
        instructionLinks,
      } = await parseAttachment(file, signal, url);
      if (parts) {
        const pdfPages = [];
        for (const part of parts) {
          if (part.bytes) {
            pdfPages.push({
              image: {
                ...(await inspectAssignmentImage(part.bytes, 'image/png')),
                pdfSha256,
              },
              ...(preview && { preview: part.bytes.toBase64() }),
            });
          } else {
            pdfPages.push({ text: part.text });
          }
        }
        trace('attachment-parsing-finished');
        return { url, pdfSha256, pdfPages, instructionLinks };
      }
      if (pdfSha256 || docxSha256) {
        const image = {
          ...(await inspectAssignmentImage(bytes, type)),
          ...(pdfSha256 ? { pdfSha256 } : { docxSha256 }),
        };
        trace('attachment-parsing-finished');
        return {
          url,
          image,
          ...(preview && { preview: bytes.toBase64() }),
        };
      }
      const instructionText = assignmentText(text, 30000, 'instruction text');
      trace('attachment-parsing-finished');
      return {
        url,
        title: '',
        text: instructionText,
        complete: true,
        scope,
        ...(instructionLinks && { instructionLinks }),
        ...(file.type === 'text/markdown' && { markdown: true }),
      };
    }
  } catch {
    trace('attachment-read-failed');
    check();
  }
  throw assignmentFailure(
    'source-unreadable',
    'The complete instruction attachment could not be read.'
  );
};
