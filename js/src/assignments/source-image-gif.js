const colorTableBytes = (flags) => (flags & 0x80 ? 3 * (2 << (flags & 7)) : 0);

const blockEnd = (bytes, start) => {
  let cursor = start;
  while (cursor < bytes.length) {
    const size = bytes[cursor++];
    if (size === 0) {
      return cursor;
    }
    cursor += size;
  }
  return null;
};

const imageEnd = (bytes, view, offset, screen) => {
  if (offset + 10 >= bytes.length) {
    return null;
  }
  const left = view.getUint16(offset + 1, true);
  const top = view.getUint16(offset + 3, true);
  const width = view.getUint16(offset + 5, true);
  const height = view.getUint16(offset + 7, true);
  const flags = bytes[offset + 9];
  const table = colorTableBytes(flags);
  if (
    !width ||
    !height ||
    left + width > screen.width ||
    top + height > screen.height ||
    (!table && !(bytes[10] & 0x80)) ||
    flags & 0x18
  ) {
    return null;
  }
  const codeOffset = offset + 10 + table;
  const codeSize = bytes[codeOffset];
  if (
    codeOffset + 1 >= bytes.length ||
    codeSize < 2 ||
    codeSize > 8 ||
    bytes[codeOffset + 1] === 0
  ) {
    return null;
  }
  return blockEnd(bytes, codeOffset + 1);
};

const controlEnd = (bytes, offset) => {
  const control = bytes[offset + 3];
  return bytes[offset + 2] === 4 &&
    (control & 0xf2) === 0 &&
    bytes[offset + 7] === 0
    ? offset + 8
    : null;
};

const extensionEnd = (bytes, cursor, mayControl) => {
  switch (bytes[cursor + 1]) {
    case 0xfe:
      return blockEnd(bytes, cursor + 2);
    case 0xf9:
      return mayControl ? controlEnd(bytes, cursor) : null;
    default:
      return null;
  }
};

/** Read the screen and exactly one image in a bounded GIF87a/GIF89a stream. */
export const gifDimensions = (bytes) => {
  const signature = String.fromCharCode(...bytes.subarray(0, 6));
  if (bytes.length < 24 || !['GIF87a', 'GIF89a'].includes(signature)) {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const screen = {
    width: view.getUint16(6, true),
    height: view.getUint16(8, true),
  };
  let control = false;
  let frame = false;
  let cursor = 13 + colorTableBytes(bytes[10]);
  while (cursor !== null && cursor < bytes.length) {
    const marker = bytes[cursor];
    if (marker === 0x3b) {
      return frame && cursor === bytes.length - 1 ? screen : null;
    }
    if (marker === 0x2c) {
      cursor = frame ? null : imageEnd(bytes, view, cursor, screen);
      frame = true;
      continue;
    }
    if (marker !== 0x21 || signature !== 'GIF89a') {
      return null;
    }
    const end = extensionEnd(bytes, cursor, !frame && !control);
    control ||= bytes[cursor + 1] === 0xf9;
    cursor = end;
  }
  return null;
};
