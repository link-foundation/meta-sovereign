import path from 'node:path';

export const vacancyArchivePath = (value, cwd = process.cwd()) => {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'string' || !value.trim() || value.includes('\0')) {
    throw new Error('--vacancy-cache-dir requires a directory path.');
  }
  return path.resolve(cwd, value);
};
