import React, { useId, useState } from 'react';
import { useT } from './i18n.js';
import { MAX_ADDITIONAL_ASSIGNMENT_SOURCES } from '../assignments/source-links.js';
import {
  ASSIGNMENT_RECOGNITION_LANGUAGES,
  DEFAULT_ASSIGNMENT_RECOGNITION_LANGUAGE,
  JPEG_IMAGE_TYPE,
  WEBP_IMAGE_TYPE,
  REVIEWABLE_IMAGE_SCOPE,
} from '../assignments/source-image.js';

const el = React.createElement;
const readableUrl = (value) => {
  try {
    const url = new URL(value);
    return (
      ['http:', 'https:'].includes(url.protocol) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
};

const imageLabels = {
  scan: {
    preview: 'assignment.instructions-scan-preview',
    transcription: 'assignment.instructions-scan-transcription',
    used: 'assignment.instructions-scan-used',
  },
  word: {
    preview: 'assignment.instructions-word-picture-preview',
    transcription: 'assignment.instructions-word-picture-transcription',
    used: 'assignment.instructions-word-picture-used',
  },
  image: {
    preview: 'assignment.instructions-image-preview',
    transcription: 'assignment.instructions-image-transcription',
    used: 'assignment.instructions-image-used',
  },
};

export const assignmentImageLabels = (image) => {
  if (image.pdfSha256) {
    return imageLabels.scan;
  }
  if (image.docxSha256) {
    return imageLabels.word;
  }
  return imageLabels.image;
};

const ImageTranscription = ({
  document: { evidence, preview, suggestion },
  text,
  review,
  disabled,
  recognize,
  recognizing,
}) => {
  const t = useT();
  const id = useId();
  const languageId = `${id}-recognition-language`;
  const labels = assignmentImageLabels(evidence.image);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [language, setLanguage] = useState(
    suggestion?.language ?? DEFAULT_ASSIGNMENT_RECOGNITION_LANGUAGE
  );
  return el('div', { className: 'col', 'data-assignment-image-review': '' }, [
    el('img', {
      key: 'preview',
      src: `data:${evidence.image.type};base64,${preview}`,
      alt: t(labels.preview),
      width: evidence.image.width,
      height: evidence.image.height,
      style: { maxWidth: '100%', height: 'auto', alignSelf: 'start' },
      onLoad: ({ currentTarget }) => {
        const { type, width, height } = evidence.image;
        const { naturalWidth, naturalHeight } = currentTarget;
        const valid =
          (naturalWidth === width && naturalHeight === height) ||
          ((type === JPEG_IMAGE_TYPE || type === WEBP_IMAGE_TYPE) &&
            naturalWidth === height &&
            naturalHeight === width);
        setLoaded(valid);
        setFailed(!valid);
      },
      onError: () => {
        setLoaded(false);
        setFailed(true);
      },
    }),
    failed
      ? el(
          'p',
          { key: 'error', role: 'alert' },
          t('assignment.instructions-image-preview-failed')
        )
      : null,
    el(
      'label',
      { key: 'recognition-language-label', htmlFor: languageId },
      t('assignment.instructions-recognition-language')
    ),
    el(
      'select',
      {
        key: 'recognition-language',
        id: languageId,
        value: language,
        disabled,
        'data-assignment-recognition-language': '',
        onChange: ({ currentTarget }) => setLanguage(currentTarget.value),
      },
      ASSIGNMENT_RECOGNITION_LANGUAGES.map((value) =>
        el(
          'option',
          { key: value, value },
          t(`assignment.instructions-recognition-${value}`)
        )
      )
    ),
    el(
      'button',
      {
        key: 'recognize',
        type: 'button',
        disabled: disabled || !loaded,
        'data-action': 'recognize-assignment-image',
        onClick: () => recognize(evidence.fingerprint, language),
      },
      t(
        recognizing === evidence.fingerprint
          ? 'assignment.instructions-recognizing'
          : 'assignment.instructions-recognize'
      )
    ),
    suggestion?.language === language
      ? el('div', { key: 'suggestion', className: 'col' }, [
          el(
            'p',
            {
              key: 'suggestion-text',
              'data-assignment-image-suggestion': '',
              style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
            },
            suggestion.text
          ),
          el(
            'button',
            {
              key: 'use-suggestion',
              type: 'button',
              disabled: disabled || !loaded || text.length > 0,
              'data-action': 'use-assignment-image-suggestion',
              onClick: () => review(evidence.fingerprint, suggestion.text),
            },
            t('assignment.instructions-use-recognition')
          ),
        ])
      : null,
    el('label', { key: 'label', htmlFor: id }, t(labels.transcription)),
    el('textarea', {
      key: 'text',
      id,
      rows: 4,
      maxLength: 30000,
      disabled: disabled || !loaded,
      value: text,
      onChange: (event) => review(evidence.fingerprint, event.target.value),
    }),
  ]);
};

const MixedPdfReview = ({ document, transcriptions, ...controls }) => {
  const t = useT();
  return el(
    'ol',
    {
      className: 'col',
      role: 'list',
      style: { listStyle: 'none', paddingInlineStart: 0 },
      'data-assignment-pdf-review': '',
    },
    document.pdfPages.map(
      ({ image, fingerprint, preview, suggestion, text }, index) => {
        const page = t('assignment.instructions-pdf-page', { page: index + 1 });
        return el('li', { key: index, style: { minWidth: 0 } }, [
          el('h4', { key: 'page' }, page),
          image
            ? el(ImageTranscription, {
                ...controls,
                key: 'review',
                document: {
                  evidence: { image, fingerprint },
                  preview,
                  suggestion,
                },
                text: transcriptions[fingerprint] ?? '',
              })
            : el(
                'p',
                {
                  key: 'text',
                  style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
                },
                text
              ),
        ]);
      }
    )
  );
};

const SourceLinkList = ({ documents, selection, inspect, disabled }) => {
  const t = useT();
  const opened = new Set(
    documents.flatMap(({ evidence }) => [evidence.url, evidence.requestedUrl])
  );
  const choices = documents.flatMap(({ evidence, links }) =>
    links
      .filter(({ url }) => !opened.has(url))
      .map((link) => ({ ...link, from: evidence.url }))
  );
  if (!choices.length) {
    return el(
      'p',
      { className: 'meta', role: 'status' },
      t('assignment.instructions-no-more-links')
    );
  }
  return el(
    'ul',
    { className: 'col', 'data-assignment-instruction-links': '' },
    choices.map(({ from, url, label }) =>
      el('li', { key: `${from} ${url}`, className: 'col' }, [
        el(
          'button',
          {
            key: 'read',
            type: 'button',
            disabled:
              disabled ||
              selection.length === MAX_ADDITIONAL_ASSIGNMENT_SOURCES,
            'data-assignment-instruction-link': url,
            onClick: () => inspect([...selection, { from, url }]),
          },
          t('assignment.instructions-include-link', { label })
        ),
        el(
          'small',
          {
            key: 'url',
            className: 'meta',
            style: { overflowWrap: 'anywhere' },
          },
          url
        ),
      ])
    )
  );
};

export const AssignmentSourceLinks = ({
  url,
  disabled,
  working,
  recognizing,
  documents,
  selection,
  inspect,
  clear,
  transcriptions,
  review,
}) => {
  const t = useT();
  if (!readableUrl(url)) {
    return null;
  }
  return el('div', { className: 'col', 'data-assignment-source-links': '' }, [
    el(
      'button',
      {
        key: 'inspect',
        type: 'button',
        disabled,
        'data-action': 'inspect-assignment-source',
        onClick: () => inspect(selection),
      },
      t(
        working
          ? 'assignment.instructions-inspecting'
          : 'assignment.instructions-inspect'
      )
    ),
    selection.length > 0
      ? el(
          'button',
          {
            key: 'clear',
            type: 'button',
            disabled,
            onClick: clear,
          },
          t('assignment.instructions-clear-links', { count: selection.length })
        )
      : null,
    documents?.length > 1
      ? el(
          'ul',
          {
            key: 'selected',
            className: 'col',
            'data-assignment-selected-instructions': '',
          },
          documents.slice(1).map(({ evidence }) =>
            el(
              'li',
              {
                key: evidence.requestedUrl,
                className: 'meta',
                style: { overflowWrap: 'anywhere' },
              },
              t('assignment.instructions-used', {
                title: evidence.title || evidence.url,
              })
            )
          )
        )
      : null,
    documents?.some(({ evidence }) => evidence.scope !== REVIEWABLE_IMAGE_SCOPE)
      ? el(SourceLinkList, {
          key: 'links',
          documents,
          selection,
          inspect,
          disabled,
        })
      : null,
    ...(documents ?? [])
      .filter(
        ({ evidence, pdfPages }) =>
          evidence.scope === REVIEWABLE_IMAGE_SCOPE || pdfPages
      )
      .map((document) => {
        const controls = {
          key: document.evidence.fingerprint,
          document,
          review,
          disabled,
          recognizing,
          recognize: (fingerprint, language) =>
            inspect(selection, fingerprint, language),
        };
        return document.pdfPages
          ? el(MixedPdfReview, { ...controls, transcriptions })
          : el(ImageTranscription, {
              ...controls,
              text: transcriptions[document.evidence.fingerprint] ?? '',
            });
      }),
  ]);
};
