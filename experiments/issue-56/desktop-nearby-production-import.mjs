// Reproduce a packaged Electron startup without the browser build dependencies.
import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    assert.notEqual(specifier, 'react', 'React is a build-only dependency');
    return nextResolve(specifier, context);
  },
});
try {
  const { attachNearbyServers } =
    await import('../../js/electron/nearby-servers.js');
  assert.equal(typeof attachNearbyServers, 'function');
  console.log('The desktop nearby-server module loads without React.');
} finally {
  hooks.deregister();
}
