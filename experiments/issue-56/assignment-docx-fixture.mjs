import { zipOf } from '../../js/tests/helpers/zip-fixture.js';

export const DOCX_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const WORD_NS =
  'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
export const DOCX_INSTRUCTIONS =
  'Prepare a parser for café receipts & preserve accents.\nUse local test records only.';

const paragraph = (content) => `<w:p><w:r>${content}</w:r></w:p>`;
const first = paragraph(
  '<w:t xml:space="preserve">Prepare a parser for </w:t><w:t>café receipts &amp; preserve accents.</w:t>'
);
const second = paragraph('<w:t>Use local test records only.</w:t>');

export const assignmentDocxFixture = (body = first + second) =>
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
      `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="${WORD_NS}"><w:body>${body}</w:body></w:document>`,
      8,
    ],
  ]);
