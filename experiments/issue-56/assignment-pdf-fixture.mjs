import {
  readAssignmentPhotoFixture,
  readAssignmentSecondScanFixture,
} from './assignment-image-fixture.mjs';

export const PDF_INSTRUCTION_PAGES = [
  'Design a greenhouse irrigation schedule for the assigned site.',
  'Account for drought conditions and include a daily water audit.',
];

const pdfDocument = (objects) => {
  let output = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = output.length;
    output += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return `${String(offset).padStart(10, '0')} 00000 n `;
  });
  const xref = output.length;
  const table = ['0000000000 65535 f ', ...offsets].join('\n');
  output += `xref\n0 ${objects.length + 1}\n${table}\ntrailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(output, 'ascii');
};

/** Build a tiny owned PDF with a real xref table and one paragraph per page. */
export const assignmentPdfFixture = (pages = PDF_INSTRUCTION_PAGES) => {
  const pageRefs = pages.map((_, index) => `${4 + 2 * index} 0 R`);
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${pages.length} /Kids [${pageRefs.join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  ];
  for (const [index, text] of pages.entries()) {
    const contentId = 5 + 2 * index;
    const lines = text.match(/.{1,70}/gu) ?? [];
    const paragraphs = lines.map(
      (line) => `(${line.replace(/[()\\]/gu, '\\$&')}) Tj`
    );
    const content = text
      ? `BT /F1 12 Tf 13 TL 40 780 Td ${paragraphs.join(' T* ')} ET\n`
      : '';
    objects.push(
      `<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 3 0 R >> >> /MediaBox [0 0 595 842] /Contents ${contentId} 0 R >>`,
      `<< /Length ${content.length} >>\nstream\n${content}endstream`
    );
  }
  return pdfDocument(objects);
};

export const PDF_LINK_LABEL = 'Read the full assignment instructions';

/** Use real PDF URI annotations over visible text or empty page regions. */
export const assignmentPdfLinkFixture = (target) => {
  const content = `BT /F1 12 Tf 40 780 Td (${PDF_LINK_LABEL}) Tj 0 -30 Td (Project homepage) Tj 0 -30 Td (Additional instructions) Tj ET\n`;
  const link = (position, url, flags = 0) =>
    `<< /Type /Annot /Subtype /Link /Rect [39 ${position - 2} 245 ${position + 14}] /F ${flags} /A << /S /URI /URI (${url}) >> >>`;
  return pdfDocument([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [4 0 R] >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 3 0 R >> >> /MediaBox [0 0 595 842] /Contents 5 0 R /Annots [6 0 R 7 0 R 8 0 R 9 0 R] >>',
    stream('', content),
    link(780, target),
    link(750, 'https://projects.example.test/'),
    link(720, 'https://hidden.example.test/', 2),
    link(690, 'https://empty.example.test/'),
  ]);
};

const stream = (attributes, content) =>
  `<< ${attributes} /Length ${content.length} >>\nstream\n${content}\nendstream`;

const scanObjects = ({
  jpeg,
  monochrome,
  alpha,
  pageRef,
  drawing = '',
  width = 420,
  pageBox = [0, 0, 420, 190],
  imageOrigin = [0, 0],
  rotation = 0,
  annotation = false,
}) => {
  const height = 190;
  const annotationRef = annotation ? `/Annots [${pageRef + 3} 0 R]` : '';
  const maskRef = alpha ? `/SMask ${pageRef + 3 + Number(annotation)} 0 R` : '';
  const encoding = monochrome
    ? '/ColorSpace /DeviceGray /BitsPerComponent 1 /Filter /ASCIIHexDecode'
    : '/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode]';
  return [
    `<< /Type /Page /Parent 2 0 R /MediaBox [${pageBox.join(' ')}] /Rotate ${rotation} ${annotationRef} /Resources << /XObject << /Scan ${pageRef + 1} 0 R >> >> /Contents ${pageRef + 2} 0 R >>`,
    stream(
      `/Type /XObject /Subtype /Image /Width 420 /Height ${height} ${encoding} ${maskRef}`,
      `${(monochrome ?? jpeg).toString('hex')}>`
    ),
    stream(
      '',
      `q ${width} 0 0 ${height} ${imageOrigin.join(' ')} cm /Scan Do Q ${drawing}`
    ),
    ...(annotation
      ? [
          '<< /Type /Annot /Subtype /Text /Rect [20 20 40 40] /Contents (Fixture annotation) >>',
        ]
      : []),
    ...(alpha
      ? [
          stream(
            `/Type /XObject /Subtype /Image /Width 420 /Height ${height} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /ASCIIHexDecode`,
            `${alpha.toString('hex')}>`
          ),
        ]
      : []),
  ];
};

/** Separate page objects with one full image on each page. */
export const assignmentScanPagesFixture = (pages) => {
  const pageRefs = [];
  const objects = [];
  for (const page of pages) {
    const pageRef = 3 + objects.length;
    pageRefs.push(`${pageRef} 0 R`);
    if (typeof page.text === 'string') {
      const escaped = page.text.replace(/[()\\]/gu, '\\$&');
      objects.push(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >> /Contents ${pageRef + 1} 0 R >>`,
        stream('', `BT /F1 12 Tf 40 780 Td (${escaped}) Tj ET\n`)
      );
    } else {
      objects.push(...scanObjects({ ...page, pageRef }));
    }
  }
  return pdfDocument([
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${pages.length} /Kids [${pageRefs.join(' ')}] >>`,
    ...objects,
  ]);
};

/** A scanned 420 × 190 page using the owned assignment-photo fixture. */
export const assignmentScanFixture = (jpeg, options) =>
  assignmentScanPagesFixture([{ jpeg, ...options }]);

export const readAssignmentMultiPageScanFixture = async () =>
  assignmentScanPagesFixture([
    { jpeg: await readAssignmentPhotoFixture() },
    { jpeg: await readAssignmentSecondScanFixture() },
  ]);
