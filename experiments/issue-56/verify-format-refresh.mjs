import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const [revision, fileList, prettierEntry] = process.argv.slice(2);
if (!revision || !fileList) {
  throw new Error(
    'Pass the baseline revision and a newline-delimited file list'
  );
}

const { __debug: debug, resolveConfig } = await import(
  prettierEntry ? pathToFileURL(resolve(prettierEntry)).href : 'prettier'
);

function markdownContent(node) {
  if (Array.isArray(node)) {
    return node.map(markdownContent);
  }
  if (!node || typeof node !== 'object') {
    return node;
  }
  return Object.fromEntries(
    Object.entries(node)
      .filter(([key]) => key !== 'position')
      .map(([key, value]) => [
        key,
        key === 'value' && node.type === 'text'
          ? value.replace(/\s+/gu, ' ')
          : markdownContent(value),
      ])
  );
}

const files = (await readFile(fileList, 'utf8')).trim().split('\n');
for (const path of files) {
  const before = execFileSync('git', ['show', `${revision}:${path}`], {
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
  });
  const after = await readFile(path, 'utf8');
  let identical;
  if (path.endsWith('.json')) {
    identical = isDeepStrictEqual(JSON.parse(after), JSON.parse(before));
  } else {
    const options = { ...(await resolveConfig(path)), filepath: path };
    const previous = await debug.parse(before, options);
    const current = await debug.parse(after, options);
    identical = isDeepStrictEqual(
      markdownContent(current.ast),
      markdownContent(previous.ast)
    );
  }
  if (!identical) {
    throw new Error(`Formatted content differs in ${path}`);
  }
  console.log(`preserved ${path}`);
}
console.log(`${files.length} files preserve parsed content`);
