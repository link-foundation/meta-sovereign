import { createHash } from 'node:crypto';
import { DOMParser } from '@xmldom/xmldom';
import { readZipEntries } from '../sources/auto-import/archive.js';
import { assignmentSectionPatterns } from '../forms/assignment-recognition.js';
import { MAX_ASSIGNMENT_INSTRUCTION_LINKS } from './source-links.js';
import { assignmentSourceUrl } from './validation.js';
import { wordPictureRelationship } from './source-docx-picture.js';
import { ASSIGNMENT_IMAGE_LIMITS } from './source-image.js';

export const DOCX_ATTACHMENT_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const WORD_RELATIONSHIPS = new Map([
  [
    'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
    'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  ],
  [
    'http://purl.oclc.org/ooxml/wordprocessingml/main',
    'http://purl.oclc.org/ooxml/officeDocument/relationships',
  ],
]);
const RELATIONSHIPS =
  'http://schemas.openxmlformats.org/package/2006/relationships';
const CONTENT_TYPES =
  'http://schemas.openxmlformats.org/package/2006/content-types';
const WORD_DOCUMENT =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml';
const DOCUMENT_RELATIONSHIPS = new Set(
  [...WORD_RELATIONSHIPS.values()].map((uri) => `${uri}/officeDocument`)
);
const DOCUMENT_XML_LIMIT = 256 * 1024;
export const DOCX_ATTACHMENT_LIMIT = 2 * 1024 * 1024;
const MAX_NODES = 6000;
const DOCUMENT_PART = 'word/document.xml';
const instructions = new RegExp(assignmentSectionPatterns.instructions, 'iu');

const unreadable = () => {
  throw new Error('unsupported or incomplete Word document body');
};

const xmlPart = (entries, name, limit) => {
  const matches = entries.filter((entry) => entry.name === name);
  if (matches.length !== 1) {
    unreadable();
  }
  const text = new TextDecoder('utf-8', { fatal: true }).decode(
    matches[0].read(limit)
  );
  if (text.includes('<!') || (text.match(/</gu)?.length ?? 0) > MAX_NODES) {
    unreadable();
  }
  return new DOMParser({ onError: unreadable }).parseFromString(
    text,
    'application/xml'
  ).documentElement;
};

const childrenOf = (node) =>
  Array.from(node.childNodes).filter((child) => child.nodeType === 1);

const verifyMainPart = (entries) => {
  const root = xmlPart(entries, '_rels/.rels', 16 * 1024);
  const relations = childrenOf(root).filter((relation) =>
    DOCUMENT_RELATIONSHIPS.has(relation.getAttribute('Type'))
  );
  if (
    root.namespaceURI !== RELATIONSHIPS ||
    root.localName !== 'Relationships' ||
    relations.length !== 1
  ) {
    unreadable();
  }
  const [relation] = relations;
  if (
    relation.namespaceURI !== RELATIONSHIPS ||
    relation.localName !== 'Relationship' ||
    ![null, '', 'Internal'].includes(relation.getAttribute('TargetMode')) ||
    ![DOCUMENT_PART, `/${DOCUMENT_PART}`].includes(
      relation.getAttribute('Target')
    )
  ) {
    unreadable();
  }
};

const verifyDocumentType = (entries) => {
  const root = xmlPart(entries, '[Content_Types].xml', 16 * 1024);
  const named = childrenOf(root).filter(
    (type) => type.getAttribute('PartName') === `/${DOCUMENT_PART}`
  );
  const [type] = named;
  if (
    root.namespaceURI !== CONTENT_TYPES ||
    root.localName !== 'Types' ||
    named.length !== 1 ||
    type.namespaceURI !== CONTENT_TYPES ||
    type.localName !== 'Override' ||
    type.getAttribute('ContentType') !== WORD_DOCUMENT
  ) {
    unreadable();
  }
  return root;
};

const BODY_ELEMENTS = {
  body: { children: ['p', 'tbl', 'sectPr'], separator: '' },
  p: { children: ['pPr', 'r', 'hyperlink'], separator: '\n' },
  hyperlink: { children: ['r'], separator: '' },
  r: { children: ['rPr', 't', 'tab', 'br', 'cr'], separator: '' },
  tbl: { children: ['tblPr', 'tblGrid', 'tr'], separator: '\n' },
  tr: { children: ['trPr', 'tc'], separator: '\n' },
  tc: { children: ['tcPr', 'p', 'tbl'], separator: '\t' },
};
const PROPERTIES = ['pPr', 'rPr', 'tblPr', 'tblGrid', 'trPr', 'tcPr', 'sectPr'];
const OMITTED_CONTENT = [
  'vanish',
  'webHidden',
  'numPr',
  'headerReference',
  'footerReference',
];

const hyperlinkReference = (node, label, relationships) => {
  const id = node.getAttributeNS(relationships, 'id');
  if (
    !id ||
    !label ||
    ['anchor', 'docLocation'].some((key) =>
      node.hasAttributeNS(node.namespaceURI, key)
    )
  ) {
    unreadable();
  }
  return { id, label };
};

const wordBody = (body, namespace, relationshipNamespace) => {
  const parts = [];
  const links = [];
  const add = (node, depth) => {
    if (depth > 40 || node.namespaceURI !== namespace) {
      unreadable();
    }
    const name = node.localName;
    if (PROPERTIES.includes(name)) {
      if (
        OMITTED_CONTENT.some(
          (field) => node.getElementsByTagNameNS(namespace, field).length > 0
        )
      ) {
        unreadable();
      }
      return;
    }
    if (name === 't') {
      if (childrenOf(node).length) {
        unreadable();
      }
      parts.push(node.textContent);
      return;
    }
    if (
      Array.from(node.childNodes).some(
        (child) => child.nodeType !== 1 && child.textContent.trim()
      )
    ) {
      unreadable();
    }
    if (name === 'tab' || name === 'br' || name === 'cr') {
      if (childrenOf(node).length) {
        unreadable();
      }
      parts.push(name === 'tab' ? '\t' : '\n');
      return;
    }
    const { children, separator } = BODY_ELEMENTS[name];
    const start = parts.length;
    for (const child of childrenOf(node)) {
      if (!children.includes(child.localName)) {
        unreadable();
      }
      add(child, depth + 1);
    }
    if (name === 'hyperlink') {
      const label = parts.slice(start).join('').trim();
      links.push(hyperlinkReference(node, label, relationshipNamespace));
    }
    parts.push(separator);
  };
  add(body, 0);
  return { text: parts.join('').trim(), links };
};

const documentRelationships = (entries) => {
  const xml = xmlPart(entries, 'word/_rels/document.xml.rels', 16 * 1024);
  if (xml.namespaceURI !== RELATIONSHIPS || xml.localName !== 'Relationships') {
    unreadable();
  }
  const byId = new Map();
  for (const link of childrenOf(xml)) {
    const id = link.getAttribute('Id');
    if (
      !id ||
      link.namespaceURI !== RELATIONSHIPS ||
      link.localName !== 'Relationship' ||
      byId.has(id)
    ) {
      unreadable();
    }
    byId.set(id, link);
  }
  return byId;
};

const externalLinks = (entries, relationships) => {
  const byId = documentRelationships(entries);
  return (id) => {
    const link = byId.get(id);
    const target = link?.getAttribute('Target');
    if (
      link?.getAttribute('Type') !== `${relationships}/hyperlink` ||
      link.getAttribute('TargetMode') !== 'External' ||
      !/^https?:\/\//iu.test(target)
    ) {
      unreadable();
    }
    return assignmentSourceUrl(target);
  };
};

const pictureTypes = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
};

const embeddedPicture = (entries, declarations, relationshipNamespace, id) => {
  const relation = documentRelationships(entries).get(id);
  const target = relation?.getAttribute('Target');
  const match = /^media\/[a-z0-9_-]+\.(png|jpe?g)$/iu.exec(target);
  if (
    relation?.getAttribute('Type') !== `${relationshipNamespace}/image` ||
    ![null, '', 'Internal'].includes(relation.getAttribute('TargetMode')) ||
    !match
  ) {
    unreadable();
  }
  const extension = match[1].toLowerCase();
  const type = pictureTypes[extension];
  const name = `word/${target}`;
  const types = childrenOf(declarations).filter(
    (part) => part.namespaceURI === CONTENT_TYPES
  );
  const overrides = types.filter(
    (part) => part.getAttribute('PartName') === `/${name}`
  );
  const defaults = types.filter(
    (part) => part.getAttribute('Extension')?.toLowerCase() === extension
  );
  const effective = overrides.length ? overrides : defaults;
  const [declaration] = effective;
  const [entry, ...duplicates] = entries.filter((item) => item.name === name);
  if (
    effective.length !== 1 ||
    declaration.localName !== (overrides.length ? 'Override' : 'Default') ||
    declaration.getAttribute('ContentType') !== type ||
    !entry ||
    duplicates.length
  ) {
    unreadable();
  }
  return { bytes: entry.read(ASSIGNMENT_IMAGE_LIMITS[type]), type };
};

/** Read supported body content without fetching relationship targets. */
export const parseAssignmentDocx = (data, documentUrl) => {
  if (data.byteLength > DOCX_ATTACHMENT_LIMIT) {
    unreadable();
  }
  const entries = readZipEntries(Buffer.from(data), { maxEntries: 128 });
  verifyMainPart(entries);
  const declarations = verifyDocumentType(entries);
  const root = xmlPart(entries, DOCUMENT_PART, DOCUMENT_XML_LIMIT);
  const { namespaceURI: namespace } = root;
  const relationshipNamespace = WORD_RELATIONSHIPS.get(namespace);
  const [body, ...remaining] = childrenOf(root);
  if (
    !relationshipNamespace ||
    root.localName !== 'document' ||
    body?.localName !== 'body' ||
    remaining.length
  ) {
    unreadable();
  }
  const pictureId = wordPictureRelationship(
    body,
    namespace,
    relationshipNamespace
  );
  if (pictureId) {
    const picture = embeddedPicture(
      entries,
      declarations,
      relationshipNamespace,
      pictureId
    );
    return {
      ...picture,
      docxSha256: createHash('sha256').update(data).digest('hex'),
    };
  }
  const { text, links } = wordBody(body, namespace, relationshipNamespace);
  if (!links.length) {
    return { text };
  }
  const locate = externalLinks(entries, relationshipNamespace);
  const selected = new Map();
  for (const { id, label } of links) {
    const url = locate(id);
    if (url !== documentUrl && instructions.test(label)) {
      selected.set(url, { label: label.slice(0, 500), url });
    }
    if (selected.size > MAX_ASSIGNMENT_INSTRUCTION_LINKS) {
      unreadable();
    }
  }
  return { text, instructionLinks: [...selected.values()] };
};
