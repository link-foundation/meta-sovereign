const CHUNK_BYTES = 128 * 1024;
export const MAX_DEVICE_FILE_BYTES = 64 * 1024 * 1024 + 2048;

/** Read a remote file of the listed size without accepting an unbounded body. */
export const readDeviceDownload = async (response, size, signal) => {
  if (
    response?.status !== 200 ||
    !response.body ||
    !Number.isSafeInteger(size) ||
    size <= 0 ||
    size > MAX_DEVICE_FILE_BYTES ||
    response.headers.get('content-type') !== 'application/octet-stream' ||
    response.headers.get('content-length') !== String(size)
  ) {
    await response?.body?.cancel().catch(() => {});
    throw new Error('The server did not return the listed file');
  }
  const reader = response.body.getReader();
  const chunks = [];
  let received = 0;
  try {
    for (
      let part = await reader.read();
      !part.done;
      part = await reader.read()
    ) {
      signal.throwIfAborted();
      received += part.value.byteLength;
      if (received > size) {
        throw new Error('The download exceeds its listed size');
      }
      chunks.push(part.value);
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  signal.throwIfAborted();
  if (received !== size) {
    throw new Error('The download is incomplete');
  }
  return new globalThis.Blob(chunks, { type: 'application/octet-stream' });
};

const encodeChunk = (bytes) => {
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return globalThis.btoa(binary);
};

const nativeName = (name) => {
  const clean = Array.from(name, (character) => {
    const code = character.codePointAt(0);
    return code < 32 ||
      (code >= 127 && code <= 159) ||
      '/\\'.includes(character)
      ? '_'
      : character;
  })
    .join('')
    .trim();
  if (['', '.', '..'].includes(clean)) {
    return 'attachment';
  }
  const encoder = new TextEncoder();
  if (encoder.encode(clean).length <= 255) {
    return clean;
  }
  // Retain the end of long Unicode names so the transfer suffix survives.
  const tail = Array.from(clean).slice(-32).join('');
  let prefix = '';
  for (const character of clean) {
    if (encoder.encode(prefix + character + tail).length > 254) {
      break;
    }
    prefix += character;
  }
  return `${prefix}_${tail}`;
};

export const downloadDeviceFile = async (blob, name, signal) => {
  signal.throwIfAborted();
  const capacitor = globalThis.Capacitor;
  if (capacitor?.isNativePlatform?.()) {
    const plugin = capacitor.Plugins?.MetaSovereignDeviceFiles;
    if (!capacitor.isPluginAvailable?.('MetaSovereignDeviceFiles') || !plugin) {
      throw new Error('Native document export is unavailable');
    }
    const { id } = await plugin.begin({
      name: nativeName(name),
      size: blob.size,
    });
    try {
      for (let offset = 0; offset < blob.size; offset += CHUNK_BYTES) {
        const bytes = new Uint8Array(
          await blob.slice(offset, offset + CHUNK_BYTES).arrayBuffer()
        );
        signal.throwIfAborted();
        await plugin.append({ id, data: encodeChunk(bytes) });
      }
      signal.throwIfAborted();
      const { saved } = (await plugin.save({ id })) ?? {};
      if (typeof saved !== 'boolean') {
        throw new Error('The native document picker did not report an outcome');
      }
      return saved ? 'saved' : 'canceled';
    } finally {
      // The native save also cleans up on success, cancellation, and failure.
      await plugin.discard({ id }).catch(() => {});
    }
  }

  const url = globalThis.URL.createObjectURL(
    blob.slice(0, blob.size, 'application/octet-stream')
  );
  const anchor = globalThis.document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  globalThis.setTimeout(() => globalThis.URL.revokeObjectURL(url), 60_000);
  return 'started';
};
