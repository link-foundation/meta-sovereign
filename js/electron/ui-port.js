import { randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { link, mkdir, open, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const portPath = (directory) => path.join(directory, 'desktop-ui-port');
const validPort = (port) => Number.isInteger(port) && port > 0 && port <= 65535;
const invalidFile = () =>
  new Error(
    'Invalid desktop-ui-port. Set --port to the existing desktop UI port.'
  );

export const readDesktopUiPort = async (directory) => {
  const file = await open(
    portPath(directory),
    constants.O_RDONLY | constants.O_NONBLOCK
  ).catch((error) => {
    if (error.code !== 'ENOENT') {
      throw error;
    }
    return null;
  });
  if (!file) {
    return 0;
  }
  try {
    const info = await file.stat();
    if (!info.isFile() || info.size < 2 || info.size > 6) {
      throw invalidFile();
    }
    const bytes = Buffer.alloc(7);
    const { bytesRead } = await file.read(bytes);
    const text = bytes.toString('utf8', 0, bytesRead);
    const port = Number(text);
    if (!validPort(port) || text !== `${port}\n`) {
      throw invalidFile();
    }
    return port;
  } finally {
    await file.close();
  }
};

export const rememberDesktopUiPort = async (directory, port) => {
  if (!validPort(port)) {
    throw new Error('Invalid desktop UI listener port');
  }
  const file = portPath(directory);
  const temporary = `${file}.${randomUUID()}.tmp`;
  await mkdir(directory, { recursive: true, mode: 0o700 });
  try {
    await writeFile(temporary, `${port}\n`, { flag: 'wx', mode: 0o600 });
    await link(temporary, file);
  } catch (error) {
    if (
      error.code !== 'EEXIST' ||
      (await readDesktopUiPort(directory)) !== port
    ) {
      throw error;
    }
  } finally {
    await rm(temporary, { force: true });
  }
};
