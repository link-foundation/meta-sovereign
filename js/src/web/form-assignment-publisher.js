import React, { useEffect, useId, useState } from 'react';
import { useT } from './i18n.js';
import { ASSIGNMENT_LANGUAGES } from '../assignments/templates.js';
import {
  DOCX_ASSIGNMENT_SCOPE,
  PDF_ASSIGNMENT_SCOPE,
  PROVIDED_ASSIGNMENT_SCOPE,
} from '../assignments/source.js';
import { REVIEWABLE_IMAGE_SCOPE } from '../assignments/source-image.js';
import { REVIEWED_PDF_SCOPE } from '../assignments/source-pdf-parts.js';
import { assignmentDraftRefusalKey } from './form-assignment-publisher-api.js';
import {
  assignmentImageLabels,
  AssignmentSourceLinks,
} from './form-assignment-source-links.js';
const el = React.createElement;
const sourceLabels = {
  [DOCX_ASSIGNMENT_SCOPE]: 'assignment.instructions-docx-used',
  [PDF_ASSIGNMENT_SCOPE]: 'assignment.instructions-pdf-used',
  [REVIEWED_PDF_SCOPE]: 'assignment.instructions-mixed-pdf-used',
};

const sourceTranscription = ({ evidence, pdfPages }, transcriptions) => {
  const { requestedUrl: url, fingerprint } = evidence;
  if (pdfPages) {
    const pages = pdfPages.flatMap((part, index) =>
      part.image
        ? [{ page: index + 1, text: transcriptions[part.fingerprint] ?? '' }]
        : []
    );
    return { url, fingerprint, pages };
  }
  return { url, fingerprint, text: transcriptions[fingerprint] ?? '' };
};

const sourceReviewParts = (documents) =>
  documents.flatMap(({ evidence, suggestion, pdfPages }) => [
    { fingerprint: evidence.fingerprint, suggestion },
    ...(pdfPages ?? []).filter(({ image }) => image),
  ]);

const SourceEvidence = ({ evidence }) => {
  const t = useT();
  const label = evidence.image
    ? assignmentImageLabels(evidence.image).used
    : (sourceLabels[evidence.scope] ?? 'assignment.instructions-used');
  return el('p', { 'data-assignment-source-evidence': '' }, [
    evidence.scope === PROVIDED_ASSIGNMENT_SCOPE
      ? t('assignment.instructions-pasted')
      : el(
          'a',
          {
            key: 'link',
            href: evidence.url,
            target: '_blank',
            rel: 'noreferrer',
          },
          t(label, {
            title: evidence.title || evidence.url,
          })
        ),
    ' · ',
    el(
      'time',
      { key: 'time', dateTime: evidence.capturedAt },
      new Date(evidence.capturedAt).toLocaleString()
    ),
  ]);
};

const DraftReview = ({ draft }) => {
  const t = useT();
  return el('div', { className: 'col', 'data-assignment-draft': draft.id }, [
    el(
      'p',
      { key: 'target' },
      `${draft.target} · ${t(`assignment.visibility.${draft.visibility}`)}`
    ),
    el(
      'p',
      { key: 'language', 'data-assignment-language': draft.language },
      t(
        draft.languageOverride
          ? 'assignment.language-owner'
          : 'assignment.language-reviewed',
        { language: ASSIGNMENT_LANGUAGES[draft.language] }
      )
    ),
    el(
      'p',
      { key: 'template' },
      t('assignment.template', {
        repository: draft.template,
        source: t(`assignment.source.${draft.catalogSource}`),
      })
    ),
    el(
      'p',
      { key: 'action' },
      t(`assignment.template.${draft.templateAction}`)
    ),
    draft.vacancyEvidence?.url
      ? el(
          'a',
          {
            key: 'vacancy',
            href: draft.vacancyEvidence.url,
            target: '_blank',
            rel: 'noreferrer',
          },
          t('assignment.vacancy-used', {
            title: draft.vacancyEvidence.vacancy.title,
          })
        )
      : null,
    draft.sourceEvidence
      ? el(SourceEvidence, { key: 'source', evidence: draft.sourceEvidence })
      : null,
    ...(draft.sourceEvidence?.additional ?? []).map(({ document }) =>
      el(SourceEvidence, { key: document.requestedUrl, evidence: document })
    ),
    el('h3', { key: 'title' }, draft.title),
    el(
      'pre',
      {
        key: 'body',
        style: {
          whiteSpace: 'pre-wrap',
          overflowWrap: 'anywhere',
          maxHeight: '24rem',
          overflow: 'auto',
        },
      },
      draft.body
    ),
  ]);
};

const PastedInstructions = ({ value, onChange, disabled }) => {
  const t = useT();
  const id = useId();
  return el('div', { className: 'col' }, [
    el(
      'label',
      { key: 'label', htmlFor: id },
      t('assignment.instructions-text')
    ),
    el('textarea', {
      key: 'input',
      id,
      value,
      onChange,
      disabled,
      maxLength: 30000,
      rows: 5,
      'data-assignment-publish-input': 'source-text',
    }),
  ]);
};

const PublisherFields = ({
  busy,
  attempted,
  target,
  setTarget,
  visibility,
  setVisibility,
  language,
  setLanguage,
  vacancyUrl,
  setVacancyUrl,
  sourceUrl,
  setSourceUrl,
  instructionLinks,
  standalone,
  sourceText,
  setSourceText,
  employers,
  setEmployers,
  refresh,
  setRefresh,
  change,
  preview,
  working,
  sourceOptions,
}) => {
  const t = useT();
  const disabled = busy || attempted;
  const needsSource = Boolean(instructionLinks?.length);
  const sourceReady = standalone
    ? Boolean(sourceUrl.trim()) !== Boolean(sourceText.trim())
    : !needsSource || Boolean(sourceUrl.trim());
  const input = (key, label, value, setter, attributes = {}) =>
    el('label', { key, className: 'col' }, [
      t(label),
      el('input', {
        key: 'input',
        value,
        onChange: change(setter),
        disabled,
        'data-assignment-publish-input': key,
        ...attributes,
      }),
    ]);
  const select = (key, label, value, setter, options) =>
    el('label', { key, className: 'col' }, [
      t(label),
      el(
        'select',
        {
          key: 'input',
          value,
          onChange: change(setter),
          disabled,
          style: { minWidth: 0, maxWidth: '100%' },
          'data-assignment-publish-input': key,
        },
        options.map(([value, label]) =>
          el('option', { key: value, value }, label)
        )
      ),
    ]);
  return el('form', { key: 'form', className: 'col', onSubmit: preview }, [
    input('target', 'assignment.target', target, setTarget, {
      required: true,
      maxLength: 140,
      placeholder: 'owner/repository',
    }),
    select('visibility', 'assignment.visibility', visibility, setVisibility, [
      ['private', t('assignment.visibility.private')],
      ['public', t('assignment.visibility.public')],
    ]),
    input('vacancy', 'assignment.vacancy', vacancyUrl, setVacancyUrl, {
      spellCheck: false,
      maxLength: 4000,
    }),
    select('language', 'assignment.language', language, setLanguage, [
      ['', t('assignment.language-auto')],
      ...Object.entries(ASSIGNMENT_LANGUAGES),
    ]),
    needsSource
      ? select(
          'detected-source',
          'assignment.instructions-detected',
          instructionLinks.includes(sourceUrl) ? sourceUrl : '',
          setSourceUrl,
          [
            ['', t('assignment.instructions-select')],
            ...instructionLinks.map((url) => [url, url]),
          ]
        )
      : null,
    input(
      'source',
      needsSource
        ? 'assignment.instructions-required'
        : 'assignment.instructions',
      sourceUrl,
      setSourceUrl,
      { type: 'url', maxLength: 4000, required: needsSource }
    ),
    el(
      'p',
      { key: 'source-hint', className: 'meta' },
      t('assignment.instructions-hint')
    ),
    sourceOptions
      ? el(AssignmentSourceLinks, {
          key: 'source-links',
          url: sourceUrl,
          disabled,
          ...sourceOptions,
        })
      : null,
    standalone
      ? el(PastedInstructions, {
          key: 'pasted',
          value: sourceText,
          onChange: change(setSourceText),
          disabled,
        })
      : null,
    el('label', { key: 'refresh', className: 'row' }, [
      el('input', {
        key: 'input',
        type: 'checkbox',
        checked: refresh,
        onChange: change(setRefresh),
        disabled,
      }),
      t('assignment.refresh'),
    ]),
    el('label', { key: 'employers', className: 'col' }, [
      t('assignment.employers'),
      el('textarea', {
        key: 'input',
        value: employers,
        maxLength: 4000,
        onChange: change(setEmployers),
        disabled,
        'data-assignment-publish-input': 'employers',
      }),
    ]),
    el(
      'button',
      {
        key: 'draft',
        type: 'submit',
        disabled: disabled || !sourceReady || sourceOptions?.needsTranscription,
        'data-action': 'draft-assignment',
      },
      t(working === 'drafting' ? 'assignment.drafting' : 'assignment.draft')
    ),
  ]);
};

const useAssignmentOperation = (busy, setBusy) => {
  const [error, setError] = useState(null);
  const [working, setWorking] = useState(null);
  const perform = async (kind, operation) => {
    if (busy) {
      return;
    }
    setBusy(true);
    setWorking(kind);
    setError(null);
    try {
      await operation();
    } catch (failure) {
      setError(failure.code ?? 'assignment-unconfirmed');
    } finally {
      setBusy(false);
      setWorking(null);
    }
  };
  return { error, setError, working, perform };
};

const RestoreAssignment = ({ api, input, busy, perform, onRestored }) => {
  const t = useT();
  if (!api.restoreFormAssignment) {
    return null;
  }
  return el(
    'button',
    {
      type: 'button',
      disabled: busy || (input.standalone && !input.target.trim()),
      'data-action': 'restore-assignment',
      onClick: () =>
        perform('restoring', async () => {
          const response = await api.restoreFormAssignment(input);
          onRestored(response);
        }),
    },
    t('assignment.restore')
  );
};

const PublicationFeedback = ({ result, error }) => {
  const t = useT();
  const refusal = assignmentDraftRefusalKey(error);
  return el(React.Fragment, null, [
    result?.ok
      ? el(
          'p',
          { key: 'success', role: 'status', 'data-assignment-published': '' },
          [
            t('assignment.verified'),
            ' ',
            el(
              'a',
              {
                key: 'issue',
                href: result.issue.url,
                target: '_blank',
                rel: 'noreferrer',
              },
              result.issue.url
            ),
          ]
        )
      : null,
    result?.state === 'uncertain'
      ? el(
          'p',
          { key: 'uncertain', role: 'alert' },
          t('assignment.uncertain', { code: result.code, stage: result.stage })
        )
      : null,
    error
      ? el(
          'p',
          {
            key: 'error',
            role: 'alert',
            'data-assignment-publish-error': error,
          },
          refusal ? t(refusal) : t('assignment.error', { code: error })
        )
      : null,
  ]);
};

const PublishAssignmentButton = ({ busy, publish, working, attempted }) => {
  const t = useT();
  const label =
    working === 'publishing' ? 'publishing' : attempted ? 'recover' : 'publish';
  return el(
    'button',
    {
      type: 'button',
      disabled: busy,
      onClick: publish,
      'data-action': 'publish-assignment',
    },
    t(`assignment.${label}`)
  );
};

export const FormAssignmentPublisher = ({
  api,
  sourceInspectionAvailable,
  inspection,
  assignment,
  busy,
  setBusy,
  onLinked,
}) => {
  const t = useT();
  const standalone = !inspection;
  const revision = assignment?.revision;
  const [target, setTarget] = useState(assignment?.repository?.fullName ?? '');
  const binding = standalone
    ? { standalone: true, target }
    : { inspection, revision, reviewId: inspection.reviewSession?.id };
  const [visibility, setVisibility] = useState('private');
  const [language, setLanguage] = useState('');
  const [vacancyUrl, setVacancyUrl] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [selectedSources, setSelectedSources] = useState([]);
  const [sourceDocuments, setSourceDocuments] = useState(null);
  const [transcriptions, setTranscriptions] = useState({});
  const [employers, setEmployers] = useState('');
  const [refresh, setRefresh] = useState(false);
  const [draft, setDraft] = useState(null);
  const [attempted, setAttempted] = useState(false);
  const [result, setResult] = useState(null);
  const { error, setError, working, perform } = useAssignmentOperation(
    busy,
    setBusy
  );
  const clearSourceLinks = () => {
    setSelectedSources([]);
    setSourceDocuments(null);
    setTranscriptions({});
  };
  const reviewedImages = (sourceDocuments ?? [])
    .filter(
      ({ evidence, pdfPages }) =>
        evidence.scope === REVIEWABLE_IMAGE_SCOPE || pdfPages
    )
    .map((document) => sourceTranscription(document, transcriptions));
  const needsTranscription = reviewedImages.some(({ text, pages }) =>
    pages ? pages.some((part) => !part.text.trim()) : !text.trim()
  );
  useEffect(() => {
    setDraft(null);
    setAttempted(false);
    setError(null);
    clearSourceLinks();
    if (assignment?.instructionLinks?.length) {
      setSourceUrl('');
    }
    setResult((value) =>
      value?.assignment?.revision === revision ? value : null
    );
  }, [revision]);
  const change =
    (setter) =>
    ({ target: field }) => {
      setter(field.type === 'checkbox' ? field.checked : field.value);
      setDraft(null);
      setResult(null);
      setError(null);
    };
  const changeSource = (value) => {
    setSourceUrl(value);
    clearSourceLinks();
  };
  const inspectSource = (selection, recognize, recognitionLanguage) =>
    perform(recognize ?? 'inspecting-source', async () => {
      let response;
      try {
        response = await api.inspectFormAssignmentSource({
          sourceUrl,
          sourceLinks: selection,
          recognize,
          recognitionLanguage,
        });
      } catch (failure) {
        if (failure.code === 'assignment-source-changed') {
          setSourceDocuments(null);
          setDraft(null);
          setResult(null);
        }
        throw failure;
      }
      const { documents } = response;
      const oldDocuments = sourceDocuments ?? [];
      const previous = new Map(
        sourceReviewParts(oldDocuments).map(({ fingerprint, suggestion }) => [
          fingerprint,
          suggestion,
        ])
      );
      setSourceDocuments(
        documents.map((document) => ({
          ...document,
          suggestion:
            document.suggestion ?? previous.get(document.evidence.fingerprint),
          ...(document.pdfPages && {
            pdfPages: document.pdfPages.map((part) =>
              part.image
                ? {
                    ...part,
                    suggestion:
                      part.suggestion ?? previous.get(part.fingerprint),
                  }
                : part
            ),
          }),
        }))
      );
      setTranscriptions((value) =>
        Object.fromEntries(
          sourceReviewParts(documents)
            .filter(({ fingerprint }) => Object.hasOwn(value, fingerprint))
            .map(({ fingerprint }) => [fingerprint, value[fingerprint]])
        )
      );
      if (selection !== selectedSources) {
        setSelectedSources(selection);
      }
      if (
        selection !== selectedSources ||
        documents.length !== oldDocuments.length ||
        documents.some(({ evidence }) => !previous.has(evidence.fingerprint))
      ) {
        setDraft(null);
        setResult(null);
      }
    });
  const preview = (event) => {
    event.preventDefault();
    return perform('drafting', async () => {
      const response = await api.draftFormAssignment({
        ...binding,
        target,
        visibility,
        languageOverride: language || undefined,
        vacancyUrl: vacancyUrl || undefined,
        sourceUrl: sourceUrl || undefined,
        ...(selectedSources.length ? { sourceLinks: selectedSources } : {}),
        ...(reviewedImages.length
          ? { sourceTranscriptions: reviewedImages }
          : {}),
        sourceText: sourceText.trim() ? sourceText : undefined,
        employers: employers
          .split('\n')
          .map((name) => name.trim())
          .filter(Boolean),
        refreshVacancy: refresh,
      });
      setDraft(response.draft);
      setResult(null);
      setAttempted(false);
    });
  };
  const publish = () =>
    perform('publishing', async () => {
      setAttempted(true);
      const response = await api.publishFormAssignment(draft);
      setResult(response);
      if (response.ok) {
        if (standalone) {
          setDraft(null);
          setAttempted(false);
        } else {
          onLinked({ ...response.assignment, issue: response.issue });
        }
      }
    });
  return el('section', { className: 'col', 'data-assignment-publisher': '' }, [
    el('h3', { key: 'heading' }, t('assignment.title')),
    el(
      'p',
      { key: 'hint', className: 'meta' },
      t(standalone ? 'assignment.standalone-hint' : 'assignment.hint')
    ),
    el(RestoreAssignment, {
      key: 'restore',
      api,
      input: binding,
      busy,
      perform,
      onRestored: ({ draft: saved, sourceText: text, attempted: issued }) => {
        const vacancy = saved.vacancyEvidence;
        setTarget(saved.target);
        setVisibility(saved.visibility);
        setLanguage(saved.languageOverride ?? '');
        setVacancyUrl(vacancy.source === 'url' ? vacancy.url : '');
        setRefresh(false);
        setSourceUrl(saved.sourceEvidence?.requestedUrl ?? '');
        setSelectedSources(
          (saved.sourceEvidence?.additional ?? []).map(
            ({ from, document }) => ({ from, url: document.requestedUrl })
          )
        );
        setSourceDocuments(null);
        setTranscriptions({});
        setSourceText(text ?? '');
        setDraft(saved);
        setAttempted(issued);
        setResult(null);
      },
    }),
    el(PublisherFields, {
      key: 'form',
      busy,
      attempted,
      target,
      setTarget,
      visibility,
      setVisibility,
      language,
      setLanguage,
      vacancyUrl,
      setVacancyUrl,
      sourceUrl,
      setSourceUrl: changeSource,
      sourceOptions:
        sourceInspectionAvailable && api.inspectFormAssignmentSource
          ? {
              working: working === 'inspecting-source',
              recognizing: working,
              documents: sourceDocuments,
              selection: selectedSources,
              inspect: inspectSource,
              transcriptions,
              needsTranscription,
              review: (fingerprint, text) => {
                setTranscriptions((value) => ({
                  ...value,
                  [fingerprint]: text,
                }));
                setDraft(null);
                setResult(null);
                setError(null);
              },
              clear: () => {
                clearSourceLinks();
                setDraft(null);
                setResult(null);
                setError(null);
              },
            }
          : null,
      instructionLinks: assignment?.instructionLinks,
      standalone,
      sourceText,
      setSourceText,
      employers,
      setEmployers,
      refresh,
      setRefresh,
      change,
      preview,
      working,
    }),
    draft ? el(DraftReview, { key: 'review', draft }) : null,
    draft
      ? el(PublishAssignmentButton, {
          key: 'publish',
          busy,
          publish,
          working,
          attempted,
        })
      : null,
    el(PublicationFeedback, { key: 'feedback', result, error }),
  ]);
};

export const StandaloneAssignmentPublisher = ({
  api,
  busy,
  setBusy,
  available,
  sourceInspectionAvailable,
}) => {
  const t = useT();
  const [opened, setOpened] = useState(false);
  if (!available || !api.draftFormAssignment || !api.publishFormAssignment) {
    return null;
  }
  return el(
    'details',
    {
      'data-standalone-assignment': '',
      onToggle: (event) => {
        if (event.currentTarget.open) {
          setOpened(true);
        }
      },
    },
    [
      el('summary', { key: 'summary' }, t('assignment.standalone')),
      opened
        ? el(FormAssignmentPublisher, {
            key: 'publisher',
            api,
            busy,
            setBusy,
            sourceInspectionAvailable,
          })
        : null,
    ]
  );
};
