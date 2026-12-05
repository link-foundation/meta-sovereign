const fourCC = (bytes, offset) =>
  String.fromCharCode(...bytes.subarray(offset, offset + 4));
const read24 = (view, offset) =>
  view.getUint8(offset) |
  (view.getUint8(offset + 1) << 8) |
  (view.getUint8(offset + 2) << 16);

const lossyDimensions = (view, start, size) => {
  if (size <= 10 || read24(view, start + 3) !== 0x2a019d) {
    return null;
  }
  const tag = read24(view, start);
  const partition = tag >>> 5;
  // The only frame must be a displayable VP8 key frame.
  if ((tag & 0x19) !== 0x10 || partition === 0 || partition >= size - 10) {
    return null;
  }
  return {
    width: view.getUint16(start + 6, true) & 0x3fff,
    height: view.getUint16(start + 8, true) & 0x3fff,
  };
};

const losslessDimensions = (view, start, size) => {
  if (size <= 5 || view.getUint8(start) !== 0x2f) {
    return null;
  }
  const header = view.getUint32(start + 1, true);
  return header >>> 29 === 0
    ? { width: 1 + (header & 0x3fff), height: 1 + ((header >>> 14) & 0x3fff) }
    : null;
};

/** Read the bounded RIFF container and the sole frame's uncompressed header. */
export const webpDimensions = (bytes) => {
  if (
    bytes.length < 26 ||
    fourCC(bytes, 0) !== 'RIFF' ||
    fourCC(bytes, 8) !== 'WEBP'
  ) {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(4, true) !== bytes.length - 8) {
    return null;
  }
  let canvas;
  let frame;
  let alpha = false;
  let cursor = 12;
  while (cursor + 8 <= bytes.length) {
    const type = fourCC(bytes, cursor);
    const size = view.getUint32(cursor + 4, true);
    const start = cursor + 8;
    const end = start + size;
    const padding = size & 1;
    if (end + padding > bytes.length || (padding && bytes[end] !== 0)) {
      return null;
    }
    switch (type) {
      case 'VP8X':
        if (cursor !== 12 || size !== 10 || bytes[start] & 0x02) {
          return null;
        }
        canvas = {
          width: 1 + read24(view, start + 4),
          height: 1 + read24(view, start + 7),
          hasAlpha: Boolean(bytes[start] & 0x10),
        };
        break;
      case 'VP8 ':
      case 'VP8L':
        if (
          frame ||
          (!canvas && (cursor !== 12 || end + padding !== bytes.length))
        ) {
          return null;
        }
        frame =
          type === 'VP8 '
            ? lossyDimensions(view, start, size)
            : !alpha && losslessDimensions(view, start, size);
        if (!frame) {
          return null;
        }
        break;
      case 'ALPH':
        if (!canvas?.hasAlpha || frame || alpha || size <= 1) {
          return null;
        }
        alpha = true;
        break;
      case 'ANIM':
      case 'ANMF':
        return null;
      default:
        if (!canvas) {
          return null;
        }
    }
    cursor = end + padding;
  }
  return frame &&
    cursor === bytes.length &&
    (!canvas ||
      (canvas.width === frame.width && canvas.height === frame.height))
    ? frame
    : null;
};
