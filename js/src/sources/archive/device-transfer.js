import { parseMediaPath } from './media-path.js';

export const MAX_COPY_BYTES = 16 * 1024 * 1024;
export const MAX_TRANSFER_HEADER = 2048;
export const TRANSFER_MARKER = 'MS-ATTACHMENT/1';
export const FILES_PER_PAGE = 25;
export const BUNDLE_MARKER = 'MS-ATTACHMENTS/1\n';
export const MAX_BUNDLE_BYTES = 64 * 1024 * 1024;
export const DEVICE_TRANSFER_SOURCE = 'device-attachments';

export const copyError = (code) => Object.assign(new Error(code), { code });

export const copyItem = (item) => {
  const parsed = typeof item?.path === 'string' && parseMediaPath(item.path);
  return parsed &&
    !item.omitted &&
    Number.isSafeInteger(item.size) &&
    item.size >= 0 &&
    item.size <= MAX_COPY_BYTES
    ? parsed
    : null;
};

export const safeName = (name) =>
  typeof name === 'string'
    ? name.split(/[/\\]/).pop().trim().slice(0, 180)
    : '';

export const readTransfer = async (file) => {
  if (!file || file.size > MAX_COPY_BYTES + MAX_TRANSFER_HEADER) {
    throw copyError('transfer');
  }
  const header = new Uint8Array(
    await file.slice(0, MAX_TRANSFER_HEADER).arrayBuffer()
  );
  const versionEnd = header.indexOf(10);
  const headerEnd = header.indexOf(10, versionEnd + 1);
  let item;
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    if (
      versionEnd < 0 ||
      headerEnd < 0 ||
      decoder.decode(header.subarray(0, versionEnd)) !== TRANSFER_MARKER
    ) {
      throw copyError('transfer');
    }
    item = JSON.parse(
      decoder.decode(header.subarray(versionEnd + 1, headerEnd))
    );
  } catch {
    throw copyError('transfer');
  }
  const parsed = copyItem(item);
  if (!parsed || file.size - (headerEnd + 1) !== item.size) {
    throw copyError('transfer');
  }
  return {
    item,
    parsed,
    bytes: new Uint8Array(await file.slice(headerEnd + 1).arrayBuffer()),
  };
};

export const unpackTransfers = async (file) => {
  if ((await file.slice(0, BUNDLE_MARKER.length).text()) !== BUNDLE_MARKER) {
    return [file];
  }
  if (file.size > MAX_BUNDLE_BYTES + MAX_TRANSFER_HEADER) {
    throw copyError('transfer');
  }
  const header = new Uint8Array(
    await file.slice(BUNDLE_MARKER.length, MAX_TRANSFER_HEADER).arrayBuffer()
  );
  const headerEnd = header.indexOf(10);
  if (headerEnd < 0) {
    throw copyError('transfer');
  }
  let lengths;
  try {
    lengths = JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(
        header.subarray(0, headerEnd)
      )
    );
  } catch {
    throw copyError('transfer');
  }
  if (
    !Array.isArray(lengths) ||
    !lengths.length ||
    lengths.length > FILES_PER_PAGE
  ) {
    throw copyError('transfer');
  }
  let offset = BUNDLE_MARKER.length + headerEnd + 1;
  if (file.size - offset > MAX_BUNDLE_BYTES) {
    throw copyError('transfer');
  }
  const parts = [];
  for (const length of lengths) {
    if (
      !Number.isSafeInteger(length) ||
      length < 1 ||
      length > MAX_COPY_BYTES + MAX_TRANSFER_HEADER ||
      length > file.size - offset
    ) {
      throw copyError('transfer');
    }
    parts.push(file.slice(offset, offset + length));
    offset += length;
  }
  if (offset !== file.size) {
    throw copyError('transfer');
  }
  return parts;
};
