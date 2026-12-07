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

export const assignmentDocxFixture = (
  body = first + second,
  relationships,
  { contentType = '', parts = [] } = {}
) =>
  zipOf([
    [
      '[Content_Types].xml',
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>${contentType}</Types>`,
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
    ...parts,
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

const DW_NS =
  'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
const A_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const PIC_NS = 'http://schemas.openxmlformats.org/drawingml/2006/picture';

const imageDrawing = (
  label
) => `<w:drawing xmlns:wp="${DW_NS}" xmlns:a="${A_NS}" xmlns:pic="${PIC_NS}">
  <wp:inline distT="0" distB="0" distL="0" distR="0">
    <wp:extent cx="4000500" cy="1809750"/>
    <wp:effectExtent l="0" t="0" r="0" b="0"/>
    <wp:docPr id="1" name="${label}"/>
    <wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>
    <a:graphic><a:graphicData uri="${PIC_NS}"><pic:pic>
      <pic:nvPicPr><pic:cNvPr id="0" name="${label}"/><pic:cNvPicPr/></pic:nvPicPr>
      <pic:blipFill><a:blip r:embed="rIdImage" cstate="print"><a:extLst>
        <a:ext uri="{28A0092B-C50C-407E-A947-70E740481C1C}"/>
      </a:extLst></a:blip><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
      <pic:spPr>
        <a:xfrm><a:off x="0" y="0"/><a:ext cx="4000500" cy="1809750"/></a:xfrm>
        <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
      </pic:spPr>
    </pic:pic></a:graphicData></a:graphic>
  </wp:inline>
</w:drawing>`;

export const defaultWordPictureSection = `<w:sectPr>
  <w:pgSz w:w="12240" w:h="15840"/>
  <w:pgMar w:top="1440" w:right="1800" w:bottom="1440" w:left="1800"
    w:header="720" w:footer="720" w:gutter="0"/>
  <w:cols w:space="720"/><w:docGrid w:linePitch="360"/>
</w:sectPr>`;

export const assignmentDocxImageFixture = (
  bytes,
  {
    extension = 'png',
    type = extension === 'png' ? 'image/png' : 'image/jpeg',
    label = 'Assignment instructions',
    mode = 'Internal',
    target = `media/instructions.${extension}`,
    transform = (body) => body,
    includeImage = true,
    duplicateImage = false,
    duplicateRelation = false,
  } = {}
) => {
  const part = [`word/media/instructions.${extension}`, bytes, 8];
  const relation = `<Relationship Id="rIdImage" Type="${OFFICE_REL_NS}/image" TargetMode="${mode}" Target="${target}"/>`;
  return assignmentDocxFixture(
    transform(paragraph(imageDrawing(label))),
    `<Relationships xmlns="${PACKAGE_REL_NS}">${relation}${duplicateRelation ? relation : ''}</Relationships>`,
    {
      contentType: `<Default Extension="${extension}" ContentType="${type}"/>`,
      parts: includeImage ? (duplicateImage ? [part, part] : [part]) : [],
    }
  );
};
