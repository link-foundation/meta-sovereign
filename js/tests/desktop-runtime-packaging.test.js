import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';
import { validateDesktopRuntime } from '../scripts/validate-desktop-runtime.mjs';

test(
  'desktop owner attention loads and localizes outside a checkout without renderer dependencies',
  { timeout: 5000 },
  async () => {
    const debug = process.env.CI_DESKTOP_PACKAGING_DEBUG === '1';
    const start = performance.now();
    const report = (stage) => {
      if (debug) {
        console.error(
          '[desktop owner attention] %s after %dms',
          stage,
          Math.round(performance.now() - start)
        );
      }
    };
    report('creating fixture');
    const out = await mkdtemp(join(tmpdir(), 'desktop-attention-boundary-'));
    try {
      await writeFile(join(out, 'package.json'), '{"type":"module"}');
      const files = [
        'js/electron/owner-attention.js',
        'js/src/automation/attention-policy.js',
        'js/src/web/translate.js',
        'js/src/web/locales',
        // The VK discovery locale imports its available settings values.
        'js/src/automation/vk-discovery-settings.js',
        'js/src/automation/vk-personal-settings.js',
        'js/src/automation/vk-friends-settings.js',
        'js/src/automation/vk-friend-stats.js',
        'js/src/automation/vk-legacy-lists.js',
        'js/src/automation/configured-settings.js',
        'js/src/storage/acknowledged-record.js',
        'js/src/storage/serialized.js',
      ];
      for (const path of files) {
        const destination = join(out, path);
        await mkdir(dirname(destination), { recursive: true });
        report(`copying ${path}`);
        await cp(new URL(`../../${path}`, import.meta.url), destination, {
          recursive: true,
        });
      }
      const entry = pathToFileURL(join(out, files[0]));
      report('importing staged module');
      const { DesktopOwnerAttention } = await import(entry.href);
      report('localizing owner attention');
      const controller = new DesktopOwnerAttention({ owner: {} });
      controller.locale = 'ru';
      const labels = controller.labels({
        item: { kind: 'captcha', focusAvailable: true },
      });
      assert.equal(labels.locale, 'ru');
      for (const label of [labels.body, labels.show, labels.later]) {
        assert.match(label, /\p{Script=Cyrillic}/u);
      }
    } finally {
      report('removing fixture');
      await rm(out, { recursive: true, force: true });
      report('fixture removed');
    }
  }
);

test(
  'desktop runtime validation refuses dependencies resolved from a surrounding checkout',
  { timeout: 5000 },
  async () => {
    const dir = await mkdtemp(join(tmpdir(), 'desktop-dependency-boundary-'));
    try {
      const out = join(dir, 'app');
      await mkdir(join(out, 'node_modules'), { recursive: true });
      const external = join(dir, 'node_modules', 'finite-fixture-dependency');
      await mkdir(external, { recursive: true });
      await writeFile(join(external, 'index.js'), 'module.exports = true;');
      await writeFile(
        join(out, 'package.json'),
        JSON.stringify({
          dependencies: { 'finite-fixture-dependency': '1.0.0' },
        })
      );
      await assert.rejects(
        validateDesktopRuntime(out),
        /Desktop dependency escaped the staged app/
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
);

for (const omitted of ['browser-commander', 'playwright', 'teleproto']) {
  test(
    `desktop validation refuses an omitted ${omitted} before loading the server`,
    { timeout: 5000 },
    async () => {
      const out = await mkdtemp(join(tmpdir(), 'desktop-provider-omission-'));
      try {
        await mkdir(join(out, 'node_modules'));
        const dependencies = {};
        for (const name of ['browser-commander', 'playwright', 'teleproto']) {
          if (name === omitted) {
            continue;
          }
          dependencies[name] = '1.0.0';
          const module = join(out, 'node_modules', name);
          await mkdir(module);
          await writeFile(join(module, 'index.js'), 'module.exports = {};');
        }
        await writeFile(
          join(out, 'package.json'),
          JSON.stringify({ dependencies })
        );
        await assert.rejects(
          validateDesktopRuntime(out),
          new RegExp(`Desktop provider dependency missing: ${omitted}`)
        );
      } finally {
        await rm(out, { recursive: true, force: true });
      }
    }
  );
}
