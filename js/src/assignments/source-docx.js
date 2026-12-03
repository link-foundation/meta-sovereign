import { DOMParser } from '@xmldom/xmldom';
import { readZipEntries } from '../sources/auto-import/archive.js';

export const DOCX_ATTACHMENT_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const WORD_NAMESPACES = new Set([
  'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
  'http://purl.oclc.org/ooxml/wordprocessingml/main',
]);
const RELATIONSHIPS =
  'http://schemas.openxmlformats.org/package/2006/relationships';
const CONTENT_TYPES =
  'http://schemas.openxmlformats.org/package/2006/content-types';
const WORD_DOCUMENT =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml';
const DOCUMENT_RELATIONSHIPS = new Set([
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument',
  'http://purl.oclc.org/ooxml/officeDocument/relationships/officeDocument',
]);
const DOCUMENT_XML_LIMIT = 256 * 1024;
export const DOCX_ATTACHMENT_LIMIT = 2 * 1024 * 1024;
const MAX_NODES = 6000;
const DOCUMENT_PART = 'word/document.xml';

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
};

const BODY_ELEMENTS = {
  body: { children: ['p', 'tbl', 'sectPr'], separator: '' },
  p: { children: ['pPr', 'r'], separator: '\n' },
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

const wordBodyText = (body, namespace) => {
  const parts = [];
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
    for (const child of childrenOf(node)) {
      if (!children.includes(child.localName)) {
        unreadable();
      }
      add(child, depth + 1);
    }
    parts.push(separator);
  };
  add(body, 0);
  return parts.join('').trim();
};

/** Read the main body of a simple Word document. Other parts stay private. */
export const parseAssignmentDocx = (data) => {
  if (data.byteLength > DOCX_ATTACHMENT_LIMIT) {
    unreadable();
  }
  const entries = readZipEntries(Buffer.from(data), { maxEntries: 128 });
  verifyMainPart(entries);
  verifyDocumentType(entries);
  const root = xmlPart(entries, DOCUMENT_PART, DOCUMENT_XML_LIMIT);
  const { namespaceURI: namespace } = root;
  const [body, ...remaining] = childrenOf(root);
  if (
    !WORD_NAMESPACES.has(namespace) ||
    root.localName !== 'document' ||
    body?.localName !== 'body' ||
    remaining.length
  ) {
    unreadable();
  }
  return wordBodyText(body, namespace);
};
