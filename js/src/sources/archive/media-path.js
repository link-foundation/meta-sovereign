export const MEDIA_NETWORKS = Object.freeze([
  'history',
  'facebook',
  'messenger',
  'instagram',
  'x',
  'linkedin',
  'whatsapp',
]);

const INLINE = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  ogg: 'audio/ogg',
  opus: 'audio/ogg',
  oga: 'audio/ogg',
  wav: 'audio/wav',
};
// Downloaded, never shown: documents, archives, and the types a browser
// would run (svg, html), which are sent as opaque bytes.
const OPAQUE = 'application/octet-stream';
const DOWNLOAD = {
  bin: OPAQUE,
  pdf: 'application/pdf',
  txt: 'text/plain; charset=utf-8',
  vcf: 'text/vcard; charset=utf-8',
  csv: 'text/csv; charset=utf-8',
  json: 'application/json',
  zip: 'application/zip',
  ...Object.fromEntries(
    [
      'doc',
      'docx',
      'xls',
      'xlsx',
      'ppt',
      'pptx',
      'heic',
      'heif',
      '3gp',
      'amr',
      'mkv',
      'svg',
      'html',
      'htm',
      'xml',
      'js',
    ].map((ext) => [ext, OPAQUE])
  ),
};

export const MEDIA_EXTENSIONS = Object.freeze([
  ...Object.keys(INLINE),
  ...Object.keys(DOWNLOAD),
]);

const URL_SHAPE =
  /^\/api\/media\/([a-z]{1,16})\/([0-9a-f]{64})(?:\.([a-z0-9]{1,8}))?$/;

export const archiveMediaInlineType = (extension) => INLINE[extension] ?? null;

export const archiveMediaContentType = (extension) =>
  archiveMediaInlineType(extension) ?? DOWNLOAD[extension] ?? OPAQUE;

/** `{network, sha256, ext}` of a valid media path, else null. */
export const parseMediaPath = (p) => {
  const m = URL_SHAPE.exec(p);
  if (!m || !MEDIA_NETWORKS.includes(m[1])) {
    return null;
  }
  const ext = m[3] ?? '';
  return ext && !MEDIA_EXTENSIONS.includes(ext)
    ? null
    : { network: m[1], sha256: m[2], ext };
};
