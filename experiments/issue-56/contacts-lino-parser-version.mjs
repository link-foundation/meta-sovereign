import { registerHooks } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadPreviousModule } from './previous-module.mjs';

const packageEntry = process.env.CONTACTS_LINO_PARSER_MODULE;
if (!packageEntry) {
  throw new Error(
    'Set CONTACTS_LINO_PARSER_MODULE to the parser package entry'
  );
}
const sourceUrl = new URL(
  '../../js/src/automation/question-profile-legacy.js',
  import.meta.url
).href;
const parserUrl = pathToFileURL(resolve(packageEntry)).href;

if (process.env.CONTACTS_LINO_BEFORE === '1') {
  loadPreviousModule(
    'd81e8e8f',
    'js/src/automation/question-profile-legacy.js'
  );
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'links-notation' && context.parentURL === sourceUrl) {
      return nextResolve(parserUrl, context);
    }
    return nextResolve(specifier, context);
  },
});
