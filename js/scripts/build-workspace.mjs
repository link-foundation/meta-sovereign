// Separate entry points keep the terminal and editor off the chat startup path.
import { build } from 'esbuild';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const output = fileURLToPath(new URL('../src/web/', import.meta.url));
const languages = [
  'javascript',
  'typescript',
  'python',
  'rust',
  'shell',
  'markdown',
  'html',
  'css',
  'yaml',
];
const features = [
  'find',
  'clipboard',
  'contextmenu',
  'bracketMatching',
  'comment',
  'folding',
  'multicursor',
  'suggest',
  'codicon',
  'gotoLine',
  'wordOperations',
];

export const buildWorkspace = async () => {
  const tools = {
    terminal: `import '@xterm/xterm/css/xterm.css';
      import {Terminal} from '@xterm/xterm';
      import {FitAddon} from '@xterm/addon-fit';
      import {mountWorkspaceTerminal} from './workspace-terminal.js';
      import {mountDesktopTerminal} from './workspace-desktop-terminal.js';
      if (globalThis.desktopTerminal && location.protocol === 'file:') {
        mountDesktopTerminal(globalThis.desktopTerminal,Terminal,FitAddon);
      } else {
        globalThis.mountWorkspaceTool = (openTerminal) => mountWorkspaceTerminal(document.body,{Terminal,FitAddon,openTerminal});
      }`,
    monaco: [
      "import * as monaco from 'monaco-editor/editor';",
      ...features.map(
        (id) => `import 'monaco-editor/features/${id}/register';`
      ),
      ...languages.map(
        (id) => `import 'monaco-editor/languages/definitions/${id}/register';`
      ),
      "import 'monaco-editor/language/json/monaco.contribution';",
      `import {mountEditor} from './workspace-editor.js';
      globalThis.MonacoEnvironment = {
        getWorker: (_, label) => new Worker(new URL(label === 'json' ? './json-worker.min.js' : './editor-worker.min.js', import.meta.url),{type:'module'})
      };
      globalThis.mountWorkspaceTool = () => mountEditor(document.body,monaco).dispose;`,
    ].join('\n'),
    'editor-worker': "import 'monaco-editor/editor/editor.worker';",
    'json-worker': "import 'monaco-editor/language/json/json.worker';",
  };
  for (const [name, contents] of Object.entries(tools)) {
    const outfile = resolve(output, `${name}.min.js`);
    await build({
      stdin: { contents, resolveDir: output },
      outfile,
      bundle: true,
      format: 'esm',
      target: 'es2022',
      minify: true,
      loader: { '.ttf': 'dataurl' },
      logLevel: 'info',
    });
  }
};
