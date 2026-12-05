import { modelFingerprint } from '../automation/answer-model-context.js';
import {
  assignmentFailure,
  assignmentSourceUrl,
  assignmentText,
  MAX_ASSIGNMENT_PDF_PAGES,
} from './validation.js';
import { MAX_ADDITIONAL_ASSIGNMENT_SOURCES } from './source-links.js';
import { jpegDimensions } from './source-image-jpeg.js';
import { webpDimensions } from './source-image-webp.js';
import { gifDimensions } from './source-image-gif.js';

const PNG_IMAGE_TYPE = 'image/png';
export const JPEG_IMAGE_TYPE = 'image/jpeg';
export const WEBP_IMAGE_TYPE = 'image/webp';
const GIF_IMAGE_TYPE = 'image/gif';
export const ASSIGNMENT_RECOGNITION_LANGUAGES = Object.freeze(['eng', 'rus']);
export const DEFAULT_ASSIGNMENT_RECOGNITION_LANGUAGE =
  ASSIGNMENT_RECOGNITION_LANGUAGES[0];
const ASSIGNMENT_IMAGE_LIMIT = 512 * 1024;
export const ASSIGNMENT_IMAGE_LIMITS = {
  [PNG_IMAGE_TYPE]: ASSIGNMENT_IMAGE_LIMIT,
  [JPEG_IMAGE_TYPE]: ASSIGNMENT_IMAGE_LIMIT,
  [WEBP_IMAGE_TYPE]: ASSIGNMENT_IMAGE_LIMIT,
  [GIF_IMAGE_TYPE]: ASSIGNMENT_IMAGE_LIMIT,
};
export const isAssignmentImageType = (type) =>
  Object.hasOwn(ASSIGNMENT_IMAGE_LIMITS, type);
export const REVIEWABLE_IMAGE_SCOPE = 'image-transcription-required';
export const REVIEWED_IMAGE_SCOPE = 'reviewed-image-text';
const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const PNG_HEADER = 0x49484452;
const PNG_DATA = 0x49444154;
const PNG_END = 0x49454e44;
const PNG_ANIMATION = 0x6163544c;
const validDimensions = (width, height) =>
  Number.isInteger(width) &&
  Number.isInteger(height) &&
  width > 0 &&
  height > 0 &&
  width <= 4096 &&
  height <= 4096 &&
  width * height <= 8_000_000;

const validImageDigest = (digest) =>
  typeof digest === 'string' && /^[a-f\d]{64}$/u.test(digest);

export const assignmentImageMetadata = (image) => {
  const { type, sha256, width, height, pdfSha256, docxSha256 } = image ?? {};
  if (
    !isAssignmentImageType(type) ||
    !validImageDigest(sha256) ||
    !validDimensions(width, height) ||
    (pdfSha256 !== undefined &&
      (type !== PNG_IMAGE_TYPE || !validImageDigest(pdfSha256))) ||
    (docxSha256 !== undefined &&
      (pdfSha256 !== undefined ||
        ![PNG_IMAGE_TYPE, JPEG_IMAGE_TYPE].includes(type) ||
        !validImageDigest(docxSha256)))
  ) {
    throw assignmentFailure(
      'source-unreadable',
      'The instruction image was not readable.'
    );
  }
  return {
    type,
    sha256,
    width,
    height,
    ...(pdfSha256 === undefined ? {} : { pdfSha256 }),
    ...(docxSha256 === undefined ? {} : { docxSha256 }),
  };
};

const pngDimensions = (bytes) => {
  if (
    bytes.length < 45 ||
    !PNG_SIGNATURE.every((byte, index) => byte === bytes[index])
  ) {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(8) !== 13 || view.getUint32(12) !== PNG_HEADER) {
    return null;
  }
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  if (!validDimensions(width, height)) {
    return null;
  }
  let data = false;
  for (let cursor = 33; cursor + 12 <= bytes.length;) {
    const length = view.getUint32(cursor);
    const chunk = view.getUint32(cursor + 4);
    cursor += length + 12;
    if (
      cursor > bytes.length ||
      chunk === PNG_ANIMATION ||
      chunk === PNG_HEADER
    ) {
      return null;
    }
    if (chunk === PNG_DATA && length > 0) {
      data = true;
    }
    if (chunk === PNG_END) {
      return data && length === 0 && cursor === bytes.length
        ? { width, height }
        : null;
    }
  }
  return null;
};

const dimensionsByType = {
  [PNG_IMAGE_TYPE]: pngDimensions,
  [JPEG_IMAGE_TYPE]: jpegDimensions,
  [WEBP_IMAGE_TYPE]: webpDimensions,
  [GIF_IMAGE_TYPE]: gifDimensions,
};

export const inspectAssignmentImage = async (bytes, type = PNG_IMAGE_TYPE) => {
  const dimensions =
    isAssignmentImageType(type) && bytes.length <= ASSIGNMENT_IMAGE_LIMITS[type]
      ? dimensionsByType[type](bytes)
      : null;
  const digest =
    dimensions &&
    validDimensions(dimensions.width, dimensions.height) &&
    (await globalThis.crypto.subtle.digest('SHA-256', bytes));
  return assignmentImageMetadata({
    type,
    sha256:
      digest &&
      Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, '0')
      ).join(''),
    ...dimensions,
  });
};

export const assignmentImageFingerprint = ({ requestedUrl, url, image }) =>
  modelFingerprint([
    REVIEWABLE_IMAGE_SCOPE,
    requestedUrl,
    url,
    assignmentImageMetadata(image),
  ]);

export const assignmentImagePreview = async (value, image) => {
  let bytes;
  try {
    if (
      typeof value === 'string' &&
      value.length <= Math.ceil(ASSIGNMENT_IMAGE_LIMIT / 3) * 4
    ) {
      const binary = globalThis.atob(value);
      if (globalThis.btoa(binary) === value) {
        bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
      }
    }
  } catch {
    // The byte validation below reports invalid base64 as an unreadable preview.
  }
  if (!bytes) {
    throw assignmentFailure(
      'source-unreadable',
      'The instruction image preview was not readable.'
    );
  }
  const actual = await inspectAssignmentImage(bytes, image.type);
  if (
    actual.sha256 !== image.sha256 ||
    actual.width !== image.width ||
    actual.height !== image.height
  ) {
    throw assignmentFailure(
      'source-changed',
      'The instruction image preview changed.'
    );
  }
  return value;
};

const invalidReviews = () =>
  assignmentFailure('input', 'Invalid reviewed instruction transcriptions.');

const reviewedPdfPages = (value) => {
  if (
    !Array.isArray(value) ||
    !value.length ||
    value.length > MAX_ASSIGNMENT_PDF_PAGES
  ) {
    throw invalidReviews();
  }
  let previous = 0;
  return value.map((entry) => {
    const { page, text } = entry ?? {};
    if (
      !Number.isInteger(page) ||
      page <= previous ||
      page > MAX_ASSIGNMENT_PDF_PAGES
    ) {
      throw invalidReviews();
    }
    previous = page;
    return { page, text: assignmentText(text, 30000, 'page transcription') };
  });
};

export const assignmentTranscriptions = (value = []) => {
  if (
    !Array.isArray(value) ||
    value.length > MAX_ADDITIONAL_ASSIGNMENT_SOURCES + 1
  ) {
    throw invalidReviews();
  }
  const byUrl = new Map();
  let length = 0;
  for (const entry of value) {
    const url = assignmentSourceUrl(entry?.url);
    if (entry?.pages !== undefined && entry.text !== undefined) {
      throw invalidReviews();
    }
    const review =
      entry?.pages === undefined
        ? {
            text: assignmentText(
              entry?.text,
              30000,
              'instruction transcription'
            ),
          }
        : { pages: reviewedPdfPages(entry.pages) };
    length +=
      review.text?.length ??
      review.pages.reduce((total, { text }) => total + text.length, 0);
    const fingerprint = entry?.fingerprint;
    if (
      byUrl.has(url) ||
      length > 30000 ||
      typeof fingerprint !== 'string' ||
      !/^[a-f\d]{64}$/u.test(fingerprint)
    ) {
      throw invalidReviews();
    }
    byUrl.set(url, { fingerprint, ...review });
  }
  return byUrl;
};
