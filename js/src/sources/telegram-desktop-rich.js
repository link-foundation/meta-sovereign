import { richPlainText } from './telegram-instant-view-shape.js';

const invalid = () => {
  throw Object.assign(
    new Error('Telegram Desktop rich metadata is unverified.'),
    {
      code: 'question-links-invalid',
    }
  );
};

const fields = (node, allowed) => {
  if (
    !node ||
    typeof node !== 'object' ||
    Array.isArray(node) ||
    Object.keys(node).some((key) => !allowed.includes(key))
  ) {
    invalid();
  }
};

const textWrappers = new Map([
  ['bold', 'TextBold'],
  ['italic', 'TextItalic'],
  ['underline', 'TextUnderline'],
  ['strikethrough', 'TextStrike'],
  ['code', 'TextFixed'],
  ['subscript', 'TextSubscript'],
  ['superscript', 'TextSuperscript'],
  ['marked', 'TextMarked'],
  ['spoiler', 'TextSpoiler'],
  ['mention', 'TextMention'],
  ['hashtag', 'TextHashtag'],
  ['bot_command', 'TextBotCommand'],
  ['cashtag', 'TextCashtag'],
  ['bank_card', 'TextBankCard'],
  ['ton_address', 'TextTonAddress'],
  ['link', 'TextAutoUrl'],
]);

const buttonActions = new Map([
  ['url', ['InlineButtonTypeUrl', 'url']],
  ['auth', ['InlineButtonTypeUrlAuth', 'url', 'forward_text', 'button_id']],
  ['web_view', ['InlineButtonTypeWebView', 'url']],
  [
    'callback',
    ['InlineButtonTypeCallback', 'data', 'dataBase64', 'requires_password'],
  ],
  [
    'callback_with_password',
    ['InlineButtonTypeCallback', 'data', 'dataBase64', 'requires_password'],
  ],
  ['user_profile', ['InlineButtonTypeUserProfile', 'user_id']],
  ['copy_text', ['InlineButtonTypeCopyText', 'copy_text']],
  ['disabled', ['InlineButtonTypeDisabled']],
  ['game', ['InlineButtonTypeCallbackGame']],
  ['buy', ['InlineButtonTypeBuy']],
  [
    'switch_inline',
    ['InlineButtonTypeSwitchInline', 'query', 'same_peer', 'peer_types'],
  ],
  [
    'switch_inline_same',
    ['InlineButtonTypeSwitchInline', 'query', 'same_peer', 'peer_types'],
  ],
]);

const buttonType = (action, string) => {
  const spec = buttonActions.get(action?.type);
  if (!spec) {
    invalid();
  }
  const [className, ...allowed] = spec;
  fields(action, ['type', ...allowed]);
  if (allowed.includes('url')) {
    return { className, url: string(action.url) };
  }
  if (className === 'InlineButtonTypeUserProfile') {
    return { className, userId: string(action.user_id) };
  }
  return { className };
};

const blockText = new Map([
  ['paragraph', 'PageBlockParagraph'],
  ['footer', 'PageBlockFooter'],
  ['thinking', 'PageBlockThinking'],
]);

const documentFields = [
  'file',
  'file_skip_reason',
  'file_name',
  'file_size',
  'thumbnail',
  'thumbnail_skip_reason',
  'thumbnail_file_size',
  'media_type',
  'sticker_emoji',
  'performer',
  'title',
  'mime_type',
  'duration_seconds',
  'width',
  'height',
];

const contact = (node, key, explicit, automatic, string) => {
  fields(node, ['type', 'text', key]);
  return node[key] === undefined
    ? { className: automatic }
    : { className: explicit, [key]: string(node[key]) };
};

const inlineTarget = (node, string) => {
  switch (node.type) {
    case 'text_link':
      fields(node, ['type', 'text', 'href', 'webpage_id']);
      return { className: 'TextUrl', url: string(node.href) };
    case 'email':
      return contact(node, 'email', 'TextEmail', 'TextAutoEmail', string);
    case 'phone':
      return contact(node, 'phone', 'TextPhone', 'TextAutoPhone', string);
    case 'mention_name':
      fields(node, ['type', 'text', 'user_id']);
      return { className: 'TextMentionName', userId: string(node.user_id) };
    case 'anchor':
      fields(node, ['type', 'text', 'name']);
      return { className: 'TextAnchor', name: string(node.name) };
    case 'button':
      fields(node, ['type', 'text', 'button', 'style']);
      return {
        className: 'TextButton',
        type: buttonType(node.button, string),
      };
    default: {
      fields(node, ['type', 'text']);
      const className = textWrappers.get(node.type);
      return className ? { className } : invalid();
    }
  }
};

const numericId = (value, string) => {
  const id = string(value);
  if (!/^\d{1,20}$/u.test(id)) {
    invalid();
  }
  return id;
};

const mediaBlocks = ({ string, array, inline, block }) => {
  const caption = (node, depth) => {
    fields(node, ['text', 'credit']);
    return {
      text: inline(node.text, depth + 1),
      credit: inline(node.credit, depth + 1),
    };
  };

  const documentBlock =
    (className, idField, flags = []) =>
    (node, depth) => {
      fields(node, [
        'type',
        'document_id',
        'caption',
        ...documentFields,
        ...flags,
      ]);
      if (flags.some((flag) => typeof node[flag] !== 'boolean')) {
        invalid();
      }
      return {
        className,
        [idField]: numericId(node.document_id, string),
        caption: caption(node.caption, depth),
      };
    };

  const gallery = (className) => (node, depth) => {
    fields(node, ['type', 'items', 'caption']);
    return {
      className,
      items: array(node.items, block, depth + 1),
      caption: caption(node.caption, depth),
    };
  };

  const map = (input) => (node, depth) => {
    fields(node, ['type', 'geo', 'zoom', 'width', 'height', 'caption']);
    const geo = node.geo;
    fields(geo, [
      'source_type',
      'latitude',
      'longitude',
      'access_hash',
      'accuracy_radius',
    ]);
    if (
      geo.source_type !== (input ? 'input_geo_point' : 'geo_point') ||
      ![node.zoom, node.width, node.height].every(Number.isInteger)
    ) {
      invalid();
    }
    return {
      className: input ? 'InputPageBlockMap' : 'PageBlockMap',
      geo: {
        className: input ? 'InputGeoPoint' : 'GeoPoint',
        lat: geo.latitude,
        long: geo.longitude,
      },
      zoom: node.zoom,
      caption: caption(node.caption, depth),
    };
  };

  return [
    [
      'photo',
      (node, depth) => {
        fields(node, [
          'type',
          'photo_id',
          'photo',
          'photo_skip_reason',
          'photo_file_size',
          'width',
          'height',
          'spoiler',
          'url',
          'webpage_id',
          'caption',
        ]);
        if (typeof node.spoiler !== 'boolean') {
          invalid();
        }
        return {
          className: 'PageBlockPhoto',
          photoId: numericId(node.photo_id, string),
          ...(node.url === undefined ? {} : { url: string(node.url) }),
          caption: caption(node.caption, depth),
        };
      },
    ],
    [
      'video',
      documentBlock('PageBlockVideo', 'videoId', [
        'autoplay',
        'loop',
        'spoiler',
      ]),
    ],
    ['audio', documentBlock('PageBlockAudio', 'audioId')],
    ['file', documentBlock('PageBlockDocument', 'documentId')],
    ['collage', gallery('PageBlockCollage')],
    ['slideshow', gallery('PageBlockSlideshow')],
    ['map', map(false)],
    ['input_map', map(true)],
  ];
};

const channelTypes = new Set([
  'chat_empty',
  'chat',
  'chat_forbidden',
  'channel',
  'channel_forbidden',
  'community',
  'community_forbidden',
]);

const cardBlocks = ({ visit, string, array, inline }) => {
  const optionalText = (value) => (value === undefined ? '' : string(value));
  const article = (node, depth) => {
    visit(depth);
    fields(node, [
      'url',
      'webpage_id',
      'title',
      'description',
      'author',
      'photo_id',
      'photo',
      'photo_skip_reason',
      'photo_file_size',
      'photo_width',
      'photo_height',
      'published_date',
      'published_date_unixtime',
    ]);
    return {
      className: 'PageRelatedArticle',
      url: string(node.url),
      webpageId: numericId(node.webpage_id, string),
      title: optionalText(node.title),
      description: optionalText(node.description),
      author: optionalText(node.author),
    };
  };

  return [
    [
      'related_articles',
      (node, depth) => {
        fields(node, ['type', 'title', 'articles']);
        if (node.articles?.length > 50) {
          invalid();
        }
        return {
          className: 'PageBlockRelatedArticles',
          title: inline(node.title, depth + 1),
          articles: array(node.articles, article, depth + 1),
        };
      },
    ],
    [
      'channel',
      (node) => {
        fields(node, ['type', 'channel']);
        const channel = node.channel;
        fields(channel, [
          'source_type',
          'id',
          'access_hash',
          'title',
          'username',
          'broadcast',
          'megagroup',
          'monoforum',
        ]);
        if (!channelTypes.has(channel.source_type)) {
          invalid();
        }
        return {
          className: 'PageBlockChannel',
          channel: {
            id: numericId(channel.id, string),
            title: optionalText(channel.title),
            username: optionalText(channel.username),
          },
        };
      },
    ],
  ];
};

const structuredBlocks = ({ visit, string, array, inline, block }) => {
  const content = (node, allowed, depth) => {
    switch (node.content) {
      case 'text':
        fields(node, [...allowed, 'text']);
        return { text: inline(node.text, depth + 1) };
      case 'blocks':
        fields(node, [...allowed, 'blocks']);
        return { blocks: array(node.blocks, block, depth + 1) };
      default:
        return invalid();
    }
  };

  const listItem = (node, depth) => {
    visit(depth);
    if (!['none', 'unchecked', 'checked'].includes(node?.task_state)) {
      invalid();
    }
    return {
      ...content(
        node,
        ['task_state', 'content', 'num', 'value', 'item_type'],
        depth
      ),
      checkbox: node.task_state !== 'none',
      checked: node.task_state === 'checked',
    };
  };

  const cell = (node, depth) => {
    visit(depth);
    fields(node, [
      'text',
      'header',
      'align',
      'vertical_align',
      'colspan',
      'rowspan',
    ]);
    if (
      typeof node.header !== 'boolean' ||
      !['left', 'center', 'right'].includes(node.align) ||
      !['top', 'middle', 'bottom'].includes(node.vertical_align)
    ) {
      invalid();
    }
    return node.text === undefined
      ? {}
      : { text: inline(node.text, depth + 1) };
  };

  const row = (node, depth) => {
    visit(depth);
    fields(node, ['cells']);
    if (node.cells?.length > 50) {
      invalid();
    }
    return { cells: array(node.cells, cell, depth + 1) };
  };

  return new Map([
    [
      'list',
      (node, depth) => {
        const ordered = node.kind === 'ordered';
        if (!ordered && node.kind !== 'bullet') {
          invalid();
        }
        fields(node, [
          'type',
          'kind',
          'items',
          ...(ordered ? ['reversed', 'start', 'list_type'] : []),
        ]);
        return {
          className: ordered ? 'PageBlockOrderedList' : 'PageBlockList',
          items: array(node.items, listItem, depth + 1),
        };
      },
    ],
    [
      'quote',
      (node, depth) => {
        if (typeof node.pullquote !== 'boolean') {
          invalid();
        }
        return {
          className:
            node.content === 'blocks'
              ? 'PageBlockBlockquoteBlocks'
              : node.pullquote
                ? 'PageBlockPullquote'
                : 'PageBlockBlockquote',
          ...content(node, ['type', 'content', 'pullquote', 'caption'], depth),
          caption: inline(node.caption, depth + 1),
        };
      },
    ],
    [
      'table',
      (node, depth) => {
        fields(node, [
          'type',
          'title',
          'bordered',
          'striped',
          'compact',
          'rows',
        ]);
        if (
          node.rows?.length > 500 ||
          [node.bordered, node.striped, node.compact].some(
            (value) => typeof value !== 'boolean'
          )
        ) {
          invalid();
        }
        return {
          className: 'PageBlockTable',
          title: inline(node.title, depth + 1),
          rows: array(node.rows, row, depth + 1),
        };
      },
    ],
    [
      'cover',
      (node, depth) => {
        fields(node, ['type', 'block']);
        return {
          className: 'PageBlockCover',
          cover: block(node.block, depth + 1),
        };
      },
    ],
    ...mediaBlocks({ string, array, inline, block }),
    ...cardBlocks({ visit, string, array, inline }),
  ]);
};

// Convert the Desktop export format into the same shape used by native history.
export const telegramDesktopRich = (rich) => {
  fields(rich, ['rtl', 'part', 'blocks']);
  if (typeof rich.part !== 'boolean' || typeof rich.rtl !== 'boolean') {
    invalid();
  }
  let count = 0;
  let characters = 0;
  const visit = (depth) => {
    if (++count > 512 || depth > 10) {
      invalid();
    }
  };
  const string = (value) => {
    if (typeof value !== 'string' || (characters += value.length) > 12000) {
      invalid();
    }
    return value;
  };
  const array = (value, member, depth) => {
    if (!Array.isArray(value) || value.length > 512 - count) {
      invalid();
    }
    return value.map((node) => member(node, depth));
  };

  const inline = (node, depth) => {
    visit(depth);
    switch (node?.type) {
      case 'empty':
        fields(node, ['type']);
        return { className: 'TextEmpty' };
      case 'plain':
        fields(node, ['type', 'text']);
        return { className: 'TextPlain', text: string(node.text) };
      case 'concat':
        fields(node, ['type', 'text']);
        return {
          className: 'TextConcat',
          texts: array(node.text, inline, depth + 1),
        };
      case 'custom_emoji':
        fields(node, ['type', 'text', 'document_id']);
        return {
          className: 'TextCustomEmoji',
          alt: string(node.text),
          documentId: string(node.document_id),
        };
      case 'math':
        fields(node, ['type', 'source']);
        return { className: 'TextMath', source: string(node.source) };
      default:
        if (!node?.type) {
          invalid();
        }
        return {
          ...inlineTarget(node, string),
          text: inline(node.text, depth + 1),
        };
    }
  };

  const pageButton = (node, depth) => {
    visit(depth);
    fields(node, ['text', 'button', 'style']);
    return {
      className: 'PageButton',
      type: buttonType(node.button, string),
      text: inline(node.text, depth + 1),
    };
  };

  const block = (node, depth) => {
    visit(depth);
    const type = node?.type;
    const simple = blockText.get(type);
    if (simple) {
      fields(node, ['type', 'text']);
      return { className: simple, text: inline(node.text, depth + 1) };
    }
    switch (type) {
      case 'heading':
        fields(node, ['type', 'text', 'level']);
        if (![1, 2, 3, 4, 5, 6].includes(node.level)) {
          invalid();
        }
        return {
          className: `PageBlockHeading${node.level}`,
          text: inline(node.text, depth + 1),
        };
      case 'code':
        fields(node, ['type', 'text', 'language']);
        return {
          className: 'PageBlockPreformatted',
          text: inline(node.text, depth + 1),
        };
      case 'details':
        fields(node, ['type', 'title', 'open', 'blocks']);
        return {
          className: 'PageBlockDetails',
          title: inline(node.title, depth + 1),
          blocks: array(node.blocks, block, depth + 1),
        };
      case 'divider':
        fields(node, ['type']);
        return { className: 'PageBlockDivider' };
      case 'anchor':
        fields(node, ['type', 'name']);
        return { className: 'PageBlockAnchor', name: string(node.name) };
      case 'math':
        fields(node, ['type', 'formula']);
        return { className: 'PageBlockMath', source: string(node.formula) };
      case 'button_row':
        fields(node, ['type', 'alignment', 'buttons']);
        if (node.buttons?.length > 20) {
          invalid();
        }
        return {
          className: 'PageBlockButtonRow',
          buttons: array(node.buttons, pageButton, depth + 1),
        };
      default:
        return (
          structured.get(type)?.(node, depth) ?? {
            className: 'PageBlockUnsupported',
          }
        );
    }
  };

  const structured = structuredBlocks({ visit, string, array, inline, block });
  return {
    className: 'RichMessage',
    part: rich.part,
    blocks: array(rich.blocks, block, 0),
  };
};

export const telegramDesktopRichBody = (rich) => {
  try {
    return richPlainText(telegramDesktopRich(rich)) || '…';
  } catch (error) {
    if (error.code !== 'question-links-invalid') {
      throw error;
    }
    return '…';
  }
};
