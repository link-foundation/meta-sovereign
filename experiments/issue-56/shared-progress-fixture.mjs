import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const [baseline] = process.argv.slice(2);
const root = fileURLToPath(new URL('../..', import.meta.url));
const fromRevision = (path) =>
  execFileSync('git', ['show', `${baseline}:${path}`], {
    cwd: root,
    encoding: 'utf8',
  });
const cssPath = 'js/src/web/app.css';
const css = baseline
  ? fromRevision(cssPath)
  : await readFile(`${root}/${cssPath}`);
const oldProgress = baseline
  ? fromRevision('js/src/web/progress-bar.js')
  : null;
const { outputFiles } = await build({
  absWorkingDir: root,
  entryPoints: ['experiments/issue-56/shared-progress-browser.mjs'],
  bundle: true,
  format: 'esm',
  write: false,
  external: ['doublets-web'],
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins:
    oldProgress === null
      ? []
      : [
          {
            name: 'previous-progress',
            setup(plugin) {
              plugin.onLoad(
                { filter: /[/\\]js[/\\]src[/\\]web[/\\]progress-bar\.js$/ },
                () => ({
                  contents: oldProgress,
                  resolveDir: `${root}/js/src/web`,
                })
              );
            },
          },
        ],
});

const markup = `<!doctype html>
<html lang="en" data-skin="t3" data-theme="dark">
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Shared progress displays</title><link rel="stylesheet" href="/app.css">
<div id="fixture"></div><script type="module" src="/fixture.js"></script>
</html>`;
const frame = `
main { margin: 0 auto; padding: 18px; max-width: 500px; display: grid; gap: 12px; }
main section { padding: 14px; border: 1px solid var(--border); border-radius: 12px; background: var(--bg-elev); }
h2 { font-size: 15px; margin: 0 0 8px; }
main p { margin: 6px 0 0; }
.attach-progress p { margin: 0; }
main button { justify-self: start; }
`;
const assets = new Map([
  ['/', ['text/html; charset=utf-8', markup]],
  ['/app.css', ['text/css; charset=utf-8', `${css}\n${frame}`]],
  ['/fixture.js', ['text/javascript; charset=utf-8', outputFiles[0].contents]],
]);

const server = createServer((request, response) => {
  if (request.url === '/favicon.ico') {
    response.writeHead(204).end();
    return;
  }
  const asset = assets.get(request.url);
  if (!asset) {
    response.writeHead(404).end();
    return;
  }
  const [type, contents] = asset;
  response
    .writeHead(200, {
      'Content-Type': type,
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'self'; style-src 'self'",
    })
    .end(contents);
});
server.listen(0, '127.0.0.1', () => {
  console.log(`http://127.0.0.1:${server.address().port}/`);
});
