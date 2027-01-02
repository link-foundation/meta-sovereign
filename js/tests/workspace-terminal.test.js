import { describe, it, expect } from 'test-anywhere';
import { executeCommand } from '../src/web/workspace-terminal-shell.js';

function workspace() {
  const files = new Map();
  return {
    listFiles: () => [...files.keys()],
    readFile: (path) => files.get(path) ?? null,
    writeFile(path, text, { append }) {
      files.set(path, (append ? (files.get(path) ?? '') : '') + text);
    },
  };
}

describe('browser workspace terminal', () => {
  it('writes, appends and reads quoted editor filenames', () => {
    const files = workspace();
    const run = (line) => executeCommand(line, files).output;
    expect(run('echo "one > two" > "a b"')).toBe('');
    expect(run("echo three>>'a b'")).toBe('');
    expect(run('ls')).toBe('a b\n');
    expect(run('cat "a b"')).toBe('one > two\nthree\n');
    expect(run('grep three "a b"')).toBe('three\n');
    expect(run('wc "a b"')).toBe('2 4 16 a b\n');
    expect(run('echo new > "a b"')).toBe('');
    expect(files.readFile('a b')).toBe('new\n');
  });

  it('never opens an output file when parsing or a command fails', () => {
    const files = workspace();
    executeCommand('echo original > file', files);
    for (const line of [
      'unknown > file',
      'cat missing > file',
      'echo text > file >> other',
      'echo "text > file',
      'echo a | cat > file',
      'echo 1; echo 2 > file',
      'echo > file extra',
      'clear > file',
      'echo >',
    ]) {
      expect(() => executeCommand(line, files)).toThrow();
    }
    expect(files.readFile('file')).toBe('original\n');
    expect(files.listFiles()).toEqual(['file']);
  });

  it('reports storage errors', () => {
    const files = workspace();
    files.writeFile = () => {
      throw new Error('Storage full');
    };
    expect(() => executeCommand('echo value > file', files)).toThrow(
      'Storage full'
    );
  });

  it('neutralizes escape codes on display while preserving file contents', () => {
    const files = workspace();
    const raw = 'abc\x1b[2J\u009b31m\r\n';
    files.writeFile('input', raw, {});
    executeCommand('cat input > copy', files);
    expect(files.readFile('copy')).toBe(raw);
    expect(executeCommand('cat copy', files).output).toBe('abc�[2J�31m\n');
  });

  it('separates session history and display controls from files', () => {
    const files = workspace();
    expect(executeCommand('history', files, ['ls', 'pwd']).output).toBe(
      '1  ls\n2  pwd\n'
    );
    expect(executeCommand('clear', files)).toEqual({ clear: true });
    expect(executeCommand('  ', files)).toEqual({ output: '' });
  });
});
