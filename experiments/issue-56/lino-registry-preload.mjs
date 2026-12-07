import { registerHooks } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const packageRoot = process.env.LINO_REGISTRY_PACKAGE_ROOT;
if (!packageRoot) {
  throw new Error(
    'Set LINO_REGISTRY_PACKAGE_ROOT to the unpacked node_modules path'
  );
}

const packageEntries = new Map([
  ['links-notation', 'links-notation/dist/index.js'],
  ['lino-objects-codec', 'lino-objects-codec/src/index.js'],
]);

registerHooks({
  resolve(specifier, context, nextResolve) {
    const entry = packageEntries.get(specifier);
    return entry
      ? {
          url: pathToFileURL(path.resolve(packageRoot, entry)).href,
          shortCircuit: true,
        }
      : nextResolve(specifier, context);
  },
});
