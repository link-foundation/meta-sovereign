import { modelFingerprint } from '../automation/answer-model-context.js';
import {
  ASSIGNMENT_IMAGE_LIMITS,
  assignmentImageMetadata,
  assignmentImagePreview,
} from './source-image.js';
import {
  assignmentFailure,
  assignmentText,
  MAX_ASSIGNMENT_PDF_PAGES,
} from './validation.js';

export const REVIEWABLE_PDF_SCOPE = 'pdf-transcription-required';
export const REVIEWED_PDF_SCOPE = 'reviewed-pdf-text';
export const validAssignmentDigest = (value) =>
  typeof value === 'string' && /^[a-f\d]{64}$/u.test(value);
const unreadable = () =>
  assignmentFailure('source-unreadable', 'The complete PDF could not be read.');

export const assignmentPdfParts = (pages, pdfSha256) => {
  if (
    !validAssignmentDigest(pdfSha256) ||
    !Array.isArray(pages) ||
    pages.length < 2 ||
    pages.length > MAX_ASSIGNMENT_PDF_PAGES
  ) {
    throw unreadable();
  }
  const parts = pages.map((page) => {
    if (page?.image && page.text === undefined) {
      const image = assignmentImageMetadata(page.image);
      if (image.pdfSha256 !== pdfSha256) {
        throw unreadable();
      }
      return { image };
    }
    if (page?.image !== undefined || page?.preview !== undefined) {
      throw unreadable();
    }
    return { text: assignmentText(page?.text, 30000, 'PDF page text') };
  });
  const images = parts.filter(({ image }) => image);
  const length = parts.reduce(
    (total, { text }) => total + (text?.length ?? 0),
    0
  );
  const pixels = images.reduce(
    (total, { image }) => total + image.width * image.height,
    0
  );
  if (
    !images.length ||
    images.length === parts.length ||
    length > 30000 ||
    pixels > 1_000_000
  ) {
    throw unreadable();
  }
  return parts;
};

export const assignmentPdfFingerprint = (
  { requestedUrl, url, pdfSha256 },
  parts,
  links
) =>
  modelFingerprint([
    REVIEWABLE_PDF_SCOPE,
    requestedUrl,
    url,
    pdfSha256,
    parts,
    links,
  ]);

export const assignmentPdfPageFingerprint = (fingerprint, page) =>
  modelFingerprint([REVIEWABLE_PDF_SCOPE, fingerprint, page]);

export const assignmentPdfPreviews = async (pages, parts) => {
  let bytes = 0;
  const previews = [];
  for (const [index, part] of parts.entries()) {
    if (!part.image) {
      previews.push(part);
      continue;
    }
    const preview = await assignmentImagePreview(
      pages[index].preview,
      part.image
    );
    const padding = preview.endsWith('==') ? 2 : Number(preview.endsWith('='));
    bytes += (preview.length / 4) * 3 - padding;
    if (bytes > ASSIGNMENT_IMAGE_LIMITS['image/png']) {
      throw unreadable();
    }
    previews.push({ ...part, preview });
  }
  return previews;
};

export const assignmentPdfReviewFingerprint = ({ fingerprint, pages }) =>
  modelFingerprint([REVIEWED_PDF_SCOPE, fingerprint, pages]);

export const assignmentPdfReview = (value) => {
  const { pdfSha256, fingerprint, reviewFingerprint } = value ?? {};
  if (
    ![pdfSha256, fingerprint, reviewFingerprint].every(validAssignmentDigest)
  ) {
    throw unreadable();
  }
  return { pdfSha256, fingerprint, reviewFingerprint };
};
