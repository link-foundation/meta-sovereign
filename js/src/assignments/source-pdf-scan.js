import { crc32, deflateSync } from 'node:zlib';
import { AnnotationMode, ImageKind, OPS } from 'pdfjs-serverless';

export const MAX_SCAN_PIXELS = 1_000_000;
const MAX_SCAN_BYTES = 512 * 1024;
const PNG_OVERHEAD = 8 + 3 * 12 + 13;
const SCAN_OPERATIONS = [
  OPS.save,
  OPS.transform,
  OPS.dependency,
  OPS.paintImageXObject,
  OPS.restore,
];

const pngChunk = (name, data) => {
  const chunk = Buffer.alloc(data.length + 12);
  chunk.writeUInt32BE(data.length);
  chunk.write(name, 4, 'ascii');
  chunk.set(data, 8);
  chunk.writeUInt32BE(crc32(chunk.subarray(4, -4)), chunk.length - 4);
  return chunk;
};

const pngPreview = ({ width, height, data }) => {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header.set([8, 2], 8);
  const stride = 3 * width;
  const rows = Buffer.alloc((stride + 1) * height);
  for (let row = 0; row < height; row++) {
    rows.set(
      data.subarray(row * stride, (row + 1) * stride),
      row * (stride + 1) + 1
    );
  }
  const compressed = deflateSync(rows, { level: 1 });
  if (compressed.length + PNG_OVERHEAD > MAX_SCAN_BYTES) {
    return null;
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
};

const scanImage = (page, [id, width, height]) => {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width > 4096 ||
    height > 4096 ||
    width * height > MAX_SCAN_PIXELS
  ) {
    return null;
  }
  const image = page.objs.get(id);
  return image?.kind === ImageKind.RGB_24BPP &&
    image.width === width &&
    image.height === height &&
    image.data?.length === width * height * 3
    ? image
    : null;
};

/** A complete preview is possible when a single RGB image is the entire page. */
export const readScannedPdfPage = async (doc, page) => {
  if (
    page.rotate !== 0 ||
    page.userUnit !== 1 ||
    doc.isPureXfa ||
    (await page.getAnnotations()).length ||
    (await doc.getFieldObjects()) ||
    (await doc.hasJSActions())
  ) {
    return null;
  }
  const { fnArray, argsArray } = await page.getOperatorList({
    annotationMode: AnnotationMode.DISABLE,
  });
  if (
    fnArray.length !== SCAN_OPERATIONS.length ||
    !SCAN_OPERATIONS.every((op, index) => op === fnArray[index])
  ) {
    return null;
  }
  const [left, bottom, right, top] = page.view;
  const pageMatrix = [right - left, 0, 0, top - bottom, left, bottom];
  if (
    argsArray[1].length !== pageMatrix.length ||
    !pageMatrix.every((value, index) => value === argsArray[1][index]) ||
    argsArray[2].length !== 1 ||
    argsArray[2][0] !== argsArray[3][0]
  ) {
    return null;
  }
  const image = scanImage(page, argsArray[3]);
  return image && pngPreview(image);
};
