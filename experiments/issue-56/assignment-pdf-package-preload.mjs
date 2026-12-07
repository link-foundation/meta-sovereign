import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';

const packageEntry = process.env.ASSIGNMENT_PDF_PACKAGE_ENTRY;
if (!packageEntry) {
  throw new Error(
    'Set ASSIGNMENT_PDF_PACKAGE_ENTRY to the unpacked PDF.js entry'
  );
}
const url = pathToFileURL(packageEntry).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    return specifier === 'pdfjs-serverless'
      ? { url, shortCircuit: true }
      : nextResolve(specifier, context);
  },
});
