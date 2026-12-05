import { crc32, deflateSync } from 'node:zlib';
import { AnnotationMode, ImageKind, OPS } from 'pdfjs-serverless';

export const MAX_SCAN_PIXELS = 1_000_000;
export const MAX_SCAN_DIMENSION = 4096;
export const MAX_SCAN_BYTES = 512 * 1024;
const PNG_OVERHEAD = 8 + 3 * 12 + 13;
const SCAN_OPERATIONS = [
  OPS.save,
  OPS.transform,
  OPS.dependency,
  OPS.paintImageXObject,
  OPS.restore,
];
const MASKED_SCAN_OPERATIONS = [
  ...SCAN_OPERATIONS.slice(0, 3),
  OPS.save,
  OPS.setGState,
  OPS.paintImageXObject,
  OPS.restore,
  OPS.restore,
];

const matchesOperations = (actual, expected) =>
  actual.length === expected.length &&
  expected.every((op, index) => op === actual[index]);

const pngChunk = (name, data) => {
  const chunk = Buffer.alloc(data.length + 12);
  chunk.writeUInt32BE(data.length);
  chunk.write(name, 4, 'ascii');
  chunk.set(data, 8);
  chunk.writeUInt32BE(crc32(chunk.subarray(4, -4)), chunk.length - 4);
  return chunk;
};

const writeScanRow = (rows, offset, image, row) => {
  if (image.kind === ImageKind.RGB_24BPP) {
    const stride = 3 * image.width;
    rows.set(image.data.subarray(row * stride, (row + 1) * stride), offset);
    return;
  }
  if (image.kind === ImageKind.RGBA_32BPP) {
    let start = 4 * row * image.width;
    for (let column = 0; column < image.width; column++, start += 4) {
      const alpha = image.data[start + 3] / 255;
      for (let channel = 0; channel < 3; channel++) {
        rows[offset + 3 * column + channel] = Math.round(
          255 - (255 - image.data[start + channel]) * alpha
        );
      }
    }
    return;
  }
  const start = row * Math.ceil(image.width / 8);
  for (let column = 0; column < image.width; column++) {
    const white = image.data[start + (column >> 3)] & (0x80 >> (column & 7));
    const pixel = offset + 3 * column;
    rows.fill(white ? 255 : 0, pixel, pixel + 3);
  }
};

export const scannedPdfPreview = (images, { width, height }) => {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header.set([8, 2], 8);
  const stride = 3 * width;
  const rows = Buffer.alloc((stride + 1) * height);
  let offset = 1;
  for (const scan of images) {
    const { image, rotation } = scan;
    const rowLength = stride + 1;
    for (let row = 0; row < scan.height; row++) {
      const start = offset + row * rowLength;
      rows.fill(255, start + 3 * scan.width, start + stride);
    }
    if (rotation === 0) {
      for (let row = 0; row < image.height; row++) {
        writeScanRow(rows, offset + row * rowLength, image, row);
      }
    } else {
      const lastColumn = 3 * (scan.width - 1);
      const lastRow = rowLength * (scan.height - 1);
      // Map the image's top-left pixel and its two axes into the PDF display.
      const [start, across, down] = {
        90: [lastColumn, rowLength, -3],
        180: [lastRow + lastColumn, -3, -rowLength],
        270: [lastRow, -rowLength, 3],
      }[rotation];
      const pixels = Buffer.alloc(3 * image.width);
      for (let row = 0; row < image.height; row++) {
        writeScanRow(pixels, 0, image, row);
        let target = offset + start + row * down;
        for (let pixel = 0; pixel < pixels.length; pixel += 3) {
          rows[target] = pixels[pixel];
          rows[target + 1] = pixels[pixel + 1];
          rows[target + 2] = pixels[pixel + 2];
          target += across;
        }
      }
    }
    offset += scan.height * rowLength;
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
    width > MAX_SCAN_DIMENSION ||
    height > MAX_SCAN_DIMENSION ||
    width * height > MAX_SCAN_PIXELS
  ) {
    return null;
  }
  const image = page.objs.get(id);
  if (image?.width !== width || image.height !== height) {
    return null;
  }
  const stride = {
    [ImageKind.RGB_24BPP]: 3 * width,
    [ImageKind.RGBA_32BPP]: 4 * width,
    [ImageKind.GRAYSCALE_1BPP]: Math.ceil(width / 8),
  }[image.kind];
  return stride && image.data?.length === stride * height ? image : null;
};

/** A complete preview is possible when a supported single image is the entire page. */
export const readScannedPdfPage = async (doc, page) => {
  const rotation = page.rotate;
  if (
    ![0, 90, 180, 270].includes(rotation) ||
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
  const masked = matchesOperations(fnArray, MASKED_SCAN_OPERATIONS);
  if (!masked && !matchesOperations(fnArray, SCAN_OPERATIONS)) {
    return null;
  }
  if (masked) {
    // PDF.js embeds the mask in the pixels and clears the canvas mask for the paint.
    const [state] = argsArray[4];
    if (
      state.length !== 1 ||
      state[0][0] !== 'SMask' ||
      state[0][1] !== false
    ) {
      return null;
    }
  }
  const paint = argsArray[masked ? 5 : 3];
  const [left, bottom, right, top] = page.view;
  const pageMatrix = [right - left, 0, 0, top - bottom, left, bottom];
  if (
    argsArray[1].length !== pageMatrix.length ||
    !pageMatrix.every((value, index) => value === argsArray[1][index]) ||
    argsArray[2].length !== 1 ||
    argsArray[2][0] !== paint[0]
  ) {
    return null;
  }
  const image = scanImage(page, paint);
  if (!image) {
    return null;
  }
  const sideways = rotation === 90 || rotation === 270;
  return {
    image,
    rotation,
    width: sideways ? image.height : image.width,
    height: sideways ? image.width : image.height,
  };
};
