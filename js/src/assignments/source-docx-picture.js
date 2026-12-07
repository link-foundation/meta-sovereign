const DRAWING = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const WORD_DRAWING =
  'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
const PICTURE = 'http://schemas.openxmlformats.org/drawingml/2006/picture';
const WORD_DRAWING_2010 =
  'http://schemas.microsoft.com/office/word/2010/wordprocessingDrawing';
const DRAWING_2010 = 'http://schemas.microsoft.com/office/drawing/2010/main';
const WORD_UNIT_IN_EMU = 635;
const EMU_PER_INCH = 914400;
const DEFAULT_PICTURE_BOX = [6 * EMU_PER_INCH, 8 * EMU_PER_INCH];
const XMLNS = 'http://www.w3.org/2000/xmlns/';

const nodeIs = (node, namespace, name) =>
  node?.namespaceURI === namespace && node.localName === name;

const children = (node) => {
  const elements = [];
  for (const child of node.childNodes) {
    if (child.nodeType === 1) {
      elements.push(child);
    } else if (child.nodeType !== 3 || child.textContent.trim()) {
      throw new Error(
        'unsupported content alongside the embedded Word picture'
      );
    }
  }
  return elements;
};

const pictureShape = (node, namespace, name, attributes = []) => {
  if (
    !nodeIs(node, namespace, name) ||
    Array.from(node.attributes).some((attribute) => {
      if (attribute.namespaceURI === XMLNS) {
        return false;
      }
      const key = attribute.namespaceURI
        ? `${attribute.namespaceURI}#${attribute.localName}`
        : attribute.localName;
      return !attributes.includes(key);
    })
  ) {
    throw new Error('unsupported embedded Word picture layout');
  }
  return children(node);
};

const leaf = (node, namespace, name, attributes) => {
  if (pictureShape(node, namespace, name, attributes).length) {
    throw new Error('unsupported embedded Word picture properties');
  }
};

const only = (node, namespace, name, attributes) => {
  const [child, ...rest] = pictureShape(node, namespace, name, attributes);
  if (!child || rest.length) {
    throw new Error('expected exactly one embedded Word picture');
  }
  return child;
};

const zeroOrMissing = (node, attributes) =>
  attributes.every((name) => [null, '0'].includes(node.getAttribute(name)));

const checkRectangle = (shape, extent) => {
  const [transform, geometry, ...rest] = pictureShape(shape, PICTURE, 'spPr');
  const [offset, size, ...other] = pictureShape(transform, DRAWING, 'xfrm');
  const adjustments = only(geometry, DRAWING, 'prstGeom', ['prst']);
  leaf(adjustments, DRAWING, 'avLst');
  leaf(offset, DRAWING, 'off', ['x', 'y']);
  leaf(size, DRAWING, 'ext', ['cx', 'cy']);
  if (
    rest.length ||
    other.length ||
    geometry.getAttribute('prst') !== 'rect' ||
    offset.getAttribute('x') !== '0' ||
    offset.getAttribute('y') !== '0' ||
    !['cx', 'cy'].every(
      (axis) => size.getAttribute(axis) === extent.getAttribute(axis)
    )
  ) {
    throw new Error('unsupported embedded Word picture transform');
  }
};

const checkInline = (inline, [maxWidth, maxHeight]) => {
  const distances = ['distT', 'distB', 'distL', 'distR'];
  const [extent, ...properties] = pictureShape(inline, WORD_DRAWING, 'inline', [
    ...distances,
    `${WORD_DRAWING_2010}#editId`,
    `${WORD_DRAWING_2010}#anchorId`,
  ]);
  const graphic = properties.pop();
  if (nodeIs(properties[0], WORD_DRAWING, 'effectExtent')) {
    const effect = properties.shift();
    const edges = ['l', 't', 'r', 'b'];
    leaf(effect, WORD_DRAWING, 'effectExtent', edges);
    if (!zeroOrMissing(effect, edges)) {
      throw new Error('unsupported embedded Word picture effect');
    }
  }
  leaf(properties.shift(), WORD_DRAWING, 'docPr', [
    'id',
    'name',
    'descr',
    'title',
  ]);
  if (properties.length) {
    const [frame] = properties;
    leaf(
      only(frame, WORD_DRAWING, 'cNvGraphicFramePr'),
      DRAWING,
      'graphicFrameLocks',
      ['noChangeAspect']
    );
    if (properties.length !== 1) {
      throw new Error('unsupported embedded Word picture frame');
    }
  }
  leaf(extent, WORD_DRAWING, 'extent', ['cx', 'cy']);
  const inRange = (axis, max) => {
    const value = extent.getAttribute(axis);
    return /^[1-9]\d{0,7}$/u.test(value) && Number(value) <= max;
  };
  if (
    !zeroOrMissing(inline, distances) ||
    !inRange('cx', maxWidth) ||
    !inRange('cy', maxHeight)
  ) {
    throw new Error('embedded Word picture exceeds the supported layout');
  }
  const data = only(graphic, DRAWING, 'graphic');
  const picture = only(data, DRAWING, 'graphicData', ['uri']);
  if (data.getAttribute('uri') !== PICTURE) {
    throw new Error('expected an embedded Word picture');
  }
  return { picture, extent };
};

const checkBlipExtension = (blipChildren) => {
  if (!blipChildren.length) {
    return;
  }
  const [list, ...rest] = blipChildren;
  const extension = only(list, DRAWING, 'extLst');
  const dpi = pictureShape(extension, DRAWING, 'ext', ['uri']);
  if (
    rest.length ||
    extension.getAttribute('uri') !== '{28A0092B-C50C-407E-A947-70E740481C1C}'
  ) {
    throw new Error('unsupported embedded Word picture extension');
  }
  if (dpi.length) {
    leaf(dpi[0], DRAWING_2010, 'useLocalDpi', ['val']);
    if (
      dpi.length !== 1 ||
      !['0', '1', 'true', 'false'].includes(dpi[0].getAttribute('val'))
    ) {
      throw new Error('unsupported embedded Word picture DPI settings');
    }
  }
};

const embeddedImageId = (picture, extent, relationshipNamespace) => {
  const [properties, fill, shape, ...rest] = pictureShape(
    picture,
    PICTURE,
    'pic'
  );
  const [description, drawing, ...other] = pictureShape(
    properties,
    PICTURE,
    'nvPicPr'
  );
  leaf(description, PICTURE, 'cNvPr', ['id', 'name', 'descr', 'title']);
  const locks = pictureShape(drawing, PICTURE, 'cNvPicPr', [
    'preferRelativeResize',
  ]);
  if (locks.length) {
    leaf(locks[0], DRAWING, 'picLocks', [
      'noChangeAspect',
      'noChangeArrowheads',
    ]);
    if (locks.length !== 1) {
      throw new Error('unsupported embedded Word picture locks');
    }
  }
  checkRectangle(shape, extent);

  const [blip, stretch, ...effects] = pictureShape(fill, PICTURE, 'blipFill');
  leaf(only(stretch, DRAWING, 'stretch'), DRAWING, 'fillRect');
  const id = blip?.getAttributeNS(relationshipNamespace, 'embed');
  if (rest.length || other.length || effects.length || !id) {
    throw new Error(
      'expected one embedded Word picture with no crop or effects'
    );
  }
  checkBlipExtension(
    pictureShape(blip, DRAWING, 'blip', [
      `${relationshipNamespace}#embed`,
      'cstate',
    ])
  );
  return id;
};

const sectionAttributes = (namespace, names) =>
  names.map((name) => `${namespace}#${name}`);

const sectionMeasure = (node, namespace, name) => {
  const value = node.getAttributeNS(namespace, name);
  if (!/^\d{1,5}$/u.test(value)) {
    throw new Error('unsupported Word page measurement');
  }
  return Number(value);
};

const sectionPictureBox = (section, namespace) => {
  if (!section) {
    return DEFAULT_PICTURE_BOX;
  }
  const [size, margin, ...layout] = pictureShape(
    section,
    namespace,
    'sectPr',
    sectionAttributes(namespace, ['rsidR', 'rsidRPr', 'rsidSect'])
  );
  leaf(
    size,
    namespace,
    'pgSz',
    sectionAttributes(namespace, ['w', 'h', 'orient', 'code'])
  );
  leaf(
    margin,
    namespace,
    'pgMar',
    sectionAttributes(namespace, [
      'top',
      'right',
      'bottom',
      'left',
      'header',
      'footer',
      'gutter',
    ])
  );
  if (nodeIs(layout[0], namespace, 'cols')) {
    const columns = layout.shift();
    leaf(
      columns,
      namespace,
      'cols',
      sectionAttributes(namespace, ['num', 'space'])
    );
    const count = columns.getAttributeNS(namespace, 'num');
    if (count && count !== '1') {
      throw new Error('unsupported Word picture column count');
    }
  }
  if (nodeIs(layout[0], namespace, 'docGrid')) {
    leaf(
      layout.shift(),
      namespace,
      'docGrid',
      sectionAttributes(namespace, ['linePitch'])
    );
  }
  if (layout.length || sectionMeasure(margin, namespace, 'gutter') !== 0) {
    throw new Error('unsupported Word picture page layout');
  }
  const available = (axis, edges) =>
    (sectionMeasure(size, namespace, axis) -
      edges.reduce(
        (total, edge) => total + sectionMeasure(margin, namespace, edge),
        0
      )) *
    WORD_UNIT_IN_EMU;
  return [
    Math.min(available('w', ['left', 'right']), DEFAULT_PICTURE_BOX[0]),
    Math.min(
      available('h', ['top', 'bottom']) - 360 * WORD_UNIT_IN_EMU,
      DEFAULT_PICTURE_BOX[1]
    ),
  ];
};

/** Read the relationship of one inline picture in an otherwise empty body. */
export const wordPictureRelationship = (
  body,
  namespace,
  relationshipNamespace
) => {
  if (!body.getElementsByTagNameNS(namespace, 'drawing').length) {
    return undefined;
  }
  const [paragraph, section, ...rest] = pictureShape(body, namespace, 'body');
  if (rest.length) {
    throw new Error('expected exactly one embedded Word picture');
  }
  const run = only(
    paragraph,
    namespace,
    'p',
    sectionAttributes(namespace, ['rsidR', 'rsidRDefault', 'rsidP'])
  );
  const drawing = only(run, namespace, 'r');
  const inline = only(drawing, namespace, 'drawing');
  const { picture, extent } = checkInline(
    inline,
    sectionPictureBox(section, namespace)
  );
  return embeddedImageId(picture, extent, relationshipNamespace);
};
