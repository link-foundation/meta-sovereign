const frameMarkers = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
]);
const unsupportedMarkers = new Set([0xd8, 0xdc, 0xde, 0xdf]);

const nextMarker = (bytes, cursor, inScan) => {
  let hadData = false;
  while (cursor < bytes.length) {
    if (bytes[cursor++] !== 0xff) {
      if (!inScan) {
        return null;
      }
      hadData = true;
      continue;
    }
    while (bytes[cursor] === 0xff) {
      cursor++;
    }
    const marker = bytes[cursor++];
    if (marker === undefined) {
      return null;
    }
    if (marker === 0 || (marker >= 0xd0 && marker <= 0xd7)) {
      if (!inScan) {
        return null;
      }
      hadData ||= marker === 0;
      continue;
    }
    return !inScan || hadData ? { marker, cursor } : null;
  }
  return null;
};

const segmentLength = (view, cursor, marker) => {
  if (
    marker < 0xc0 ||
    unsupportedMarkers.has(marker) ||
    cursor + 2 > view.byteLength
  ) {
    return 0;
  }
  const length = view.getUint16(cursor);
  if (length < 2 || cursor + length > view.byteLength) {
    return 0;
  }
  if (
    marker === 0xe2 &&
    length >= 6 &&
    view.getUint32(cursor + 2) === 0x4d504600
  ) {
    return 0; // Multi-picture format.
  }
  return length;
};

const readFrame = (view, cursor, marker, length) => {
  if (marker > 0xc2 || length < 8 || view.getUint8(cursor + 2) !== 8) {
    return null;
  }
  const components = view.getUint8(cursor + 7);
  if (![1, 3, 4].includes(components) || length !== 8 + 3 * components) {
    return null;
  }
  return {
    components,
    height: view.getUint16(cursor + 3),
    width: view.getUint16(cursor + 5),
  };
};

const validScan = (bytes, cursor, length, frame) => {
  const count = bytes[cursor + 2];
  return (
    frame &&
    length >= 8 &&
    count > 0 &&
    count <= frame.components &&
    length === 6 + 2 * count
  );
};

/** Read the dimensions of a single 8-bit Huffman DCT JPEG frame. */
export const jpegDimensions = (bytes) => {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return null;
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let frame;
  let hadScan = false;
  let inScan = false;
  let cursor = 2;
  while (cursor < bytes.length) {
    const entry = nextMarker(bytes, cursor, inScan);
    if (!entry) {
      return null;
    }
    const { marker } = entry;
    cursor = entry.cursor;
    if (marker === 0xd9) {
      return hadScan && cursor === bytes.length ? frame : null;
    }
    const length = segmentLength(view, cursor, marker);
    if (!length) {
      return null;
    }

    if (frameMarkers.has(marker)) {
      if (frame) {
        return null;
      }
      frame = readFrame(view, cursor, marker, length);
      if (!frame) {
        return null;
      }
    }
    inScan = marker === 0xda;
    if (inScan) {
      if (!validScan(bytes, cursor, length, frame)) {
        return null;
      }
      hadScan = true;
    }
    cursor += length;
  }
  return null;
};
