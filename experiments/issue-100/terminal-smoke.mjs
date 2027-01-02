// Exercise the native binding with a fixed command and no interactive shell.
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import pty from '@lydell/node-pty';
import { startPty } from '../../js/electron/desktop-terminal.js';
const windows = process.platform === 'win32';
const session = startPty(tmpdir(), (_, args, opts) =>
  windows
    ? pty.spawn('cmd.exe', ['/d', '/c', 'echo workspace-ready'], opts)
    : pty.spawn('/bin/sh', ['-c', 'echo workspace-ready'], opts)
);
let output = '';
session.onData((text) => {
  output += text;
});
const result = await new Promise((resolve) => session.onExit(resolve));
assert.equal(result.exitCode, 0);
assert.equal(output.trim(), 'workspace-ready');
