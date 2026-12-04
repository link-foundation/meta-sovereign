import { zipOf } from '../../js/tests/helpers/zip-fixture.js';

export const DOCX_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const WORD_NS =
  'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const OFFICE_REL_NS =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE_REL_NS =
  'http://schemas.openxmlformats.org/package/2006/relationships';
export const DOCX_INSTRUCTIONS =
  'Prepare a parser for café receipts & preserve accents.\nUse local test records only.';
export const DOCX_LINK_LABEL = 'Additional assignment instructions';

const paragraph = (content) => `<w:p><w:r>${content}</w:r></w:p>`;
const first = paragraph(
  '<w:t xml:space="preserve">Prepare a parser for </w:t><w:t>café receipts &amp; preserve accents.</w:t>'
);
const second = paragraph('<w:t>Use local test records only.</w:t>');

export const assignmentDocxFixture = (body = first + second, relationships) =>
  zipOf([
    [
      '[Content_Types].xml',
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    ],
    [
      '_rels/.rels',
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    ],
    [
      'word/document.xml',
      `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="${WORD_NS}"${relationships === undefined ? '' : ` xmlns:r="${OFFICE_REL_NS}"`}><w:body>${body}</w:body></w:document>`,
      8,
    ],
    ...(relationships ? [['word/_rels/document.xml.rels', relationships]] : []),
  ]);

const fixtureHyperlink = (id, label) =>
  `<w:hyperlink r:id="${id}"><w:r><w:t>${label}</w:t></w:r></w:hyperlink>`;

export const assignmentDocxLinkFixture = (
  url,
  { mode = 'External', id = 'rId5', duplicate = false } = {}
) => {
  const relationship = (relationshipId, target) =>
    `<Relationship Id="${relationshipId}" Type="${OFFICE_REL_NS}/hyperlink" TargetMode="${mode}" Target="${target.replaceAll('&', '&amp;')}"/>`;
  const body = `<w:p>${fixtureHyperlink('rId5', DOCX_LINK_LABEL)}${fixtureHyperlink('rId6', 'Documentation')}</w:p>`;
  const declarations = [
    relationship(id, url),
    relationship('rId6', 'https://references.example.test/docs'),
    ...(duplicate ? [relationship(id, 'https://different.example.test/')] : []),
  ];
  return assignmentDocxFixture(
    first + second + body,
    `<Relationships xmlns="${PACKAGE_REL_NS}">${declarations.join('')}</Relationships>`
  );
};
