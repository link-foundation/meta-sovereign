import { CstKind, Parser } from 'links-notation';
import { parseIndented } from 'lino-objects-codec';

const listFields = new Map([
  ['friends', ['priorityIds']],
  ['cleanup', ['priorityIds']],
  ['outgoing', ['priorityIds']],
  [
    'wall',
    [
      'priorityIds',
      'communities',
      'restrictedCommunities',
      'messages',
      'attachments',
    ],
  ],
  ['birthday', ['priorityIds', 'messages', 'stickers', 'attachments']],
]);
const parser = new Parser({
  comments: false,
  maxInputSize: 64 * 1024,
  maxDepth: 8,
});
const contentTokens = (line) =>
  line.children.filter(
    ({ kind }) => kind !== CstKind.WHITESPACE && kind !== CstKind.NEWLINE
  );
const definitionFor = (definitions, lines, name) => {
  const entries = lines?.filter(({ tokens }) => tokens[0]?.value === name);
  const tokens = entries?.length === 1 ? entries[0].tokens : [];
  const reference = tokens[1];
  return tokens.length === 2 &&
    reference.kind === CstKind.REFERENCE &&
    !reference.quote
    ? definitions.get(reference.value)
    : undefined;
};

/** Bare keys in a VK policy denote empty lists in older Lino configuration. */
const normalizeBareLists = (text, inline) => {
  const tree = parser.parseCst(text);
  const definitions = new Map();
  let root;
  let entries;
  for (const line of tree.children) {
    const tokens = contentTokens(line);
    if (!tokens.length) {
      continue;
    }
    if (line.children[0].kind !== CstKind.WHITESPACE) {
      entries = [];
      definitions.set(tokens[0].value, entries);
      root ??= entries;
    } else {
      entries?.push({ line, tokens });
    }
  }
  const automations = inline
    ? root
    : definitionFor(definitions, root, 'automations');
  const policies = definitionFor(definitions, automations, 'vk');
  const replacements = new Map();
  for (const [name, fields] of listFields) {
    const entries = definitionFor(definitions, policies, name) ?? [];
    for (const { line, tokens } of entries) {
      const [key] = tokens;
      if (tokens.length === 1 && !key.quote && fields.includes(key.value)) {
        if (
          entries.filter(({ tokens }) => tokens[0]?.value === key.value)
            .length !== 1
        ) {
          throw new Error('Ambiguous bare VK list field.');
        }
        replacements.set(line, line.text.replace(/[ \t]*(\r?\n)?$/u, ' ()$1'));
      }
    }
  }
  return replacements.size
    ? tree.children.map((line) => replacements.get(line) ?? line.text).join('')
    : text;
};

export const parseAutomationConfiguration = (text, { inline = false } = {}) => {
  try {
    const { obj } = parseIndented({ text });
    const vk = (inline ? obj : obj?.automations)?.vk;
    // A definition containing only bare keys decodes as a list of items.
    if (
      !Object.keys(vk ?? {}).some(
        (name) => listFields.has(name) && Array.isArray(vk[name])
      )
    ) {
      return obj;
    }
  } catch {
    // A definition with both a bare key and named values needs normalization.
  }
  return parseIndented({ text: normalizeBareLists(text, inline) }).obj;
};
