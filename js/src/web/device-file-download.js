const CHUNK_BYTES = 128 * 1024;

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
      await plugin.save({ id });
    } finally {
      // The native save also cleans up on success, cancellation, and failure.
      await plugin.discard({ id }).catch(() => {});
    }
    return;
  }

  const url = globalThis.URL.createObjectURL(
    blob.slice(0, blob.size, 'application/octet-stream')
  );
  const anchor = globalThis.document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  globalThis.setTimeout(() => globalThis.URL.revokeObjectURL(url), 60_000);
};
