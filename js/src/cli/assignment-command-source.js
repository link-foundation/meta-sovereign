import { constants } from 'node:fs';
import { open } from 'node:fs/promises';
import { addAbortSignal } from 'node:stream';
import { providedAssignmentText } from '../assignments/source.js';
import { assignmentTranscriptions } from '../assignments/source-image.js';
import { decodeWire } from '../transport/lino.js';

const byteLimit = 120000;
const invalidInstructions = () =>
  new Error(
    'Use a regular UTF-8 instruction file or piped text within 30,000 characters.'
  );

const fromFile = async (
  name,
  signal,
  limit = byteLimit,
  invalid = invalidInstructions
) => {
  const file = await open(name, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > limit) {
      throw invalid();
    }
    const bytes = Buffer.alloc(stat.size + 1);
    let offset = 0;
    while (offset < bytes.length) {
      signal?.throwIfAborted();
      const { bytesRead } = await file.read(
        bytes,
        offset,
        bytes.length - offset
      );
      if (bytesRead === 0) {
        break;
      }
      offset += bytesRead;
    }
    if (offset !== stat.size) {
      throw invalid();
    }
    return bytes.subarray(0, offset);
  } finally {
    await file.close();
  }
};

export const readAssignmentTranscriptions = async (path) => {
  if (path === undefined) {
    return undefined;
  }
  const invalid = () =>
    new Error(
      'Use a regular Lino file with reviewed instruction transcriptions.'
    );
  if (typeof path !== 'string' || !path.trim()) {
    throw invalid();
  }
  try {
    const bytes = await fromFile(path, undefined, 256 * 1024, invalid);
    const reviews = assignmentTranscriptions(decodeWire(bytes));
    return [...reviews].map(([url, review]) => ({ url, ...review }));
  } catch {
    throw invalid();
  }
};

const fromStdin = async (input, signal) => {
  if (input.isTTY) {
    throw invalidInstructions();
  }
  let offset = 0;
  const bytes = Buffer.alloc(byteLimit);
  for await (const chunk of addAbortSignal(signal, input)) {
    const part = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    if (offset + part.length > bytes.length) {
      throw invalidInstructions();
    }
    offset += part.copy(bytes, offset);
  }
  return bytes.subarray(0, offset);
};

export const assignmentSourceArguments = (args) => {
  const { from, url, file, source } = args;
  if (from === undefined) {
    const active =
      args.server !== undefined || args['review-slot'] !== undefined;
    return {
      file,
      url,
      standalone: !active && !file && !url && source !== undefined,
    };
  }
  if (
    typeof from !== 'string' ||
    !from.trim() ||
    file !== undefined ||
    url !== undefined
  ) {
    throw new Error('Choose --from, --file or --url for the assignment.');
  }
  if (/^https?:\/\//iu.test(from)) {
    return { url: from, standalone: false };
  }
  if (source !== undefined) {
    throw new Error('Choose one standalone instruction source.');
  }
  return { from, standalone: true };
};

export const readAssignmentCommandText = async (from, input, signal) => {
  const bytes =
    from === '-'
      ? await fromStdin(input ?? process.stdin, signal)
      : await fromFile(from, signal);
  signal.throwIfAborted();
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw invalidInstructions();
  }
  return providedAssignmentText(text);
};
