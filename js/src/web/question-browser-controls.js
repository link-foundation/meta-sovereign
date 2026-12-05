import React from 'react';
import { AnswerEvidence } from './question-evidence.js';
import { useT } from './i18n.js';
import { getLocalStorage } from '../storage/local-storage.js';
import { BrowserAnswerWatchControls } from './question-browser-watch-controls.js';
import { BrowserPendingTurn } from './question-browser-pending.js';
import { BrowserTextAnswer } from './question-browser-text-controls.js';
import { BrowserUnreadControls } from './question-unread-controls.js';

const el = React.createElement;
const remember = (key, id) => {
  try {
    const storage = getLocalStorage();
    if (id) {
      storage?.setItem(key, id);
    } else if (id === null) {
      storage?.removeItem(key);
    }
    return storage?.getItem(key) ?? '';
  } catch {
    return '';
  }
};
const Field = ({ label, value, change, ...props }) =>
  el('label', { className: 'field' }, [
    el('span', { key: 'label', className: 'field-label' }, label),
    el('input', {
      key: 'input',
      value,
      onChange: (event) => change(event.target.value),
      ...props,
    }),
  ]);

const BrowserAnswerAction = ({
  result,
  option,
  setOption,
  blocked,
  select,
  reply,
  textAvailable,
  run,
  api,
  receive,
}) => {
  const t = useT();
  return result.strictOptions
    ? el('fieldset', { className: 'col', disabled: blocked }, [
        el('legend', { key: 'legend' }, t('browserAnswer.options')),
        ...result.answerOptions.map((label, index) =>
          el('label', { key: index, className: 'check' }, [
            el('input', {
              key: 'input',
              type: 'radio',
              name: result.id,
              value: label,
              checked: option === label,
              onChange: () => setOption(label),
              disabled:
                result.answerOptions.filter((value) => value === label)
                  .length !== 1,
            }),
            label,
          ])
        ),
        !result.answerOptions.length
          ? el(
              'p',
              { key: 'pending', className: 'meta' },
              t('browserAnswer.pending')
            )
          : null,
        el(
          'button',
          {
            key: 'send',
            type: 'button',
            className: 'primary',
            disabled: blocked || !option || result.hasDraft,
            'data-browser-answer-select': true,
            onClick: () => select({ id: result.id, option, confirm: true }),
          },
          t('browserAnswer.select', { option: option || '…' })
        ),
      ])
    : el('div', { className: 'col' }, [
        el(
          'button',
          {
            key: 'prefill',
            type: 'button',
            disabled:
              blocked ||
              !result.plan?.complete ||
              !result.plan?.text ||
              result.hasDraft ||
              result.prefilled,
            onClick: () =>
              run(async () =>
                receive(await api.prefillBrowserAnswer({ id: result.id }))
              ),
          },
          t(
            result.prefilled
              ? 'browserAnswer.prefilled'
              : 'browserAnswer.prefill'
          )
        ),
        textAvailable
          ? el(BrowserTextAnswer, { key: result.id, result, blocked, reply })
          : null,
      ]);
};

const BrowserAnswerTarget = ({
  caps,
  busy,
  source,
  setSource,
  reference,
  setReference,
  browserUrl,
  setBrowserUrl,
  change,
  inspect,
}) => {
  const t = useT();
  return caps?.available
    ? el('fieldset', { className: 'col', disabled: busy }, [
        el('label', { key: 'source', className: 'field' }, [
          el(
            'span',
            { key: 'label', className: 'field-label' },
            t('browserAnswer.source')
          ),
          el(
            'select',
            {
              key: 'select',
              value: source,
              'aria-label': t('browserAnswer.source'),
              onChange: (event) => change(setSource)(event.target.value),
            },
            caps.sources.map((entry) =>
              el('option', { key: entry.id, value: entry.id }, entry.name)
            )
          ),
        ]),
        el(Field, {
          key: 'chat',
          label: t('browserAnswer.chat'),
          value: reference,
          change: change(setReference),
          maxLength: 480,
        }),
        el(Field, {
          key: 'url',
          label: t('browserAnswer.url'),
          value: browserUrl,
          change: change(setBrowserUrl),
          maxLength: 4096,
        }),
        el(
          'button',
          {
            key: 'inspect',
            type: 'button',
            disabled: !reference.trim(),
            'data-browser-answer-inspect': true,
            onClick: inspect,
          },
          t('browserAnswer.inspect')
        ),
      ])
    : caps
      ? el('p', { className: 'meta' }, t('browserAnswer.unavailable'))
      : null;
};

const reviewBlocked = (result, busy, pending) =>
  busy ||
  pending ||
  result.expired ||
  result.question.outgoing ||
  ['sending', 'sent', 'unknown'].includes(result.status);

const reviewStatusKey = (result) => {
  if (result.outbox?.resolvedBy === 'user') {
    return `browserAnswer.${result.status === 'sent' ? 'markedSent' : result.status}`;
  }
  const prefix =
    result.outbox?.answerType === 'text' ? 'browserText' : 'browserAnswer';
  return `${prefix}.${result.status}`;
};

const BrowserAnswerReview = ({
  result,
  option,
  setOption,
  busy,
  pending,
  select,
  reply,
  textAvailable,
  run,
  api,
  receive,
}) => {
  const t = useT();
  if (!result) {
    return null;
  }
  const blocked = reviewBlocked(result, busy, pending);
  return el(
    'div',
    { className: 'col', 'data-browser-answer-review': result.id },
    [
      el(
        'small',
        { key: 'target', className: 'meta' },
        `${result.target.source} · ${result.chat}`
      ),
      el(BrowserPendingTurn, {
        key: 'question',
        snapshot: result,
        plan: result.plan,
      }),
      el(
        'p',
        {
          key: 'status',
          role: 'status',
          'data-browser-answer-status': result.status,
        },
        t(reviewStatusKey(result))
      ),
      result.outbox?.receipt
        ? el(
            'small',
            { key: 'receipt', className: 'meta' },
            t('browserAnswer.receipt', { id: result.outbox.receipt.messageId })
          )
        : null,
      pending
        ? el(
            'p',
            { key: 'pendingResponse', role: 'status' },
            t(
              result.strictOptions
                ? 'browserAnswer.unconfirmed'
                : 'browserText.unconfirmed'
            )
          )
        : null,
      result.question.outgoing
        ? el(
            'p',
            { key: 'outgoing', className: 'meta' },
            t('browserAnswer.outgoing')
          )
        : null,
      result.hasDraft
        ? el(
            'p',
            { key: 'owner', className: 'meta' },
            t(
              result.strictOptions
                ? 'browserAnswer.ownerDraft'
                : 'browserText.ownerDraft'
            )
          )
        : null,
      result.expired
        ? el(
            'p',
            { key: 'expired', className: 'meta' },
            t('browserAnswer.expired')
          )
        : null,
      result.plan
        ? el(
            'pre',
            {
              key: 'plan',
              className: 'wrap',
              style: { whiteSpace: 'pre-wrap' },
            },
            result.plan.text || t('questions.noAnswer')
          )
        : null,
      el(AnswerEvidence, { key: 'evidence', answer: result.plan }),
      el(BrowserAnswerAction, {
        key: 'action',
        result,
        option,
        setOption,
        blocked,
        select,
        reply,
        textAvailable,
        run,
        api,
        receive,
      }),
      el(
        'button',
        {
          key: 'statusButton',
          type: 'button',
          disabled: busy,
          onClick: () =>
            run(async () =>
              receive(await api.browserAnswerStatus({ id: result.id }))
            ),
        },
        t(
          result.strictOptions ? 'browserAnswer.recover' : 'browserText.recover'
        )
      ),
    ]
  );
};

const scopedBrowserKey = (key, worker) =>
  worker ? `${key}.worker.${encodeURIComponent(worker)}` : key;

const browserAnswerDefaults = (chat, worker) => ({
  source: chat?.source ?? 'hh',
  reference: String(chat?.chat ?? ''),
  key: scopedBrowserKey(
    `metaSovereign.browserAnswer.${chat?.key ?? 'settings'}`,
    worker
  ),
});

const watchAvailable = (caps, source) =>
  caps?.watchSources?.some((entry) => entry.id === source);

const unavailableBrowser = { available: false, sources: [] };
const browserSourceAvailable = (caps, source) =>
  caps?.available && caps.sources.some((entry) => entry.id === source);

const useBrowserAnswerCapabilities = (api) => {
  const [caps, setCaps] = React.useState(null);
  const revision = React.useRef(0);
  React.useEffect(() => {
    let closed = false;
    let unsubscribe;
    const unavailable = () => {
      if (!closed) {
        revision.current += 1;
        setCaps(unavailableBrowser);
      }
    };
    const subscribe = api?.onBrowserWorkerDisconnect
      ? api.onBrowserWorkerDisconnect(unavailable)
      : api?.on?.((event) => {
          if (event.type === 'mode-change' && !event.online) {
            unavailable();
          }
        });
    Promise.resolve(subscribe)
      .then((remove) => {
        if (closed) {
          remove?.();
        } else {
          unsubscribe = remove;
        }
      })
      .catch(() => {});
    return () => {
      closed = true;
      revision.current += 1;
      unsubscribe?.();
    };
  }, [api]);
  return { caps, setCaps, revision };
};

const loadBrowserAnswer = async (api, key, receive, target) => {
  const revision = target.revision.current;
  const current = () => revision === target.revision.current;
  const value = await api.browserAnswerCapabilities().catch((error) => {
    if (current()) {
      target.caps(unavailableBrowser);
    }
    throw error;
  });
  if (!current()) {
    return;
  }
  target.caps(value);
  if (value.available) {
    if (!browserSourceAvailable(value, target.current)) {
      target.source(value.sources[0].id);
    }
    await restoreBrowserAnswer(api, key, receive, target, current, value);
  }
};

const restoreBrowserAnswer = async (
  api,
  key,
  receive,
  target,
  current,
  caps
) => {
  const id = remember(key);
  if (id) {
    const restored = await api.browserAnswerStatus({ id });
    if (!current() || !browserSourceAvailable(caps, restored.target.source)) {
      return;
    }
    receive(restored);
    target.source(restored.target.source);
    target.chat(restored.target.chat);
    target.url(restored.target.browserUrl ?? '');
  }
};

const noticeAvailable = (caps, source) =>
  caps?.noticeSources?.some((entry) => entry.id === source);

const useBrowserReview = (chat, api) => {
  const initial = browserAnswerDefaults(chat, api?.browserWorkerOrigin);
  const [source, setSource] = React.useState(initial.source);
  const [reference, setReference] = React.useState(initial.reference);
  const [browserUrl, setBrowserUrl] = React.useState('');
  const [result, setResult] = React.useState(null);
  const [option, setOption] = React.useState('');
  const [pending, setPending] = React.useState(false);
  const key = initial.key;
  const receive = (value) => {
    setResult(value);
    setPending(false);
    remember(key, value.id);
    setOption((before) =>
      value.answerOptions.includes(before) ? before : (value.plan?.option ?? '')
    );
  };
  const change = (set) => (value) => {
    set(value);
    setResult(null);
    setOption('');
    setPending(false);
  };
  return {
    key,
    source,
    setSource,
    reference,
    setReference,
    browserUrl,
    setBrowserUrl,
    result,
    option,
    setOption,
    pending,
    setPending,
    receive,
    change,
  };
};

const unreadAvailable = (caps, source, field = 'unreadSources') =>
  caps?.[field]?.some((entry) => entry.id === source);
const textAvailable = (caps, result, api) =>
  caps?.textSources?.some((entry) => entry.id === result?.target.source) &&
  typeof api.replyBrowserText === 'function';

const loadOnDisclosure = (caps, run, load) => (event) => {
  if (
    event.target === event.currentTarget &&
    event.currentTarget.open &&
    !caps?.available
  ) {
    run(load);
  }
};

const selectUnreadReview = async (api, id, setReference, receive) => {
  const value = await api.browserAnswerStatus({ id });
  setReference(value.chat);
  receive(value);
};

const ReloadBrowserCapabilities = ({ busy, reload }) => {
  const t = useT();
  return el(
    'button',
    { type: 'button', disabled: busy, onClick: reload },
    t('browserAnswer.reload')
  );
};

const useBrowserAction = (setBusy, setError, t) => {
  const active = React.useRef(false);
  return async (work) => {
    if (active.current) {
      return;
    }
    active.current = true;
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (err) {
      setError(t('browserAnswer.error', { code: err.code ?? 'unconfirmed' }));
    } finally {
      active.current = false;
      setBusy(false);
    }
  };
};

/** Shared by Chat, Operator and question settings; no action on initial render. */
export const BrowserAnswerControls = ({ api, chat, planning = {} }) => {
  const t = useT();
  const { caps, setCaps, revision } = useBrowserAnswerCapabilities(api);
  const {
    key,
    source,
    setSource,
    reference,
    setReference,
    browserUrl,
    setBrowserUrl,
    result,
    option,
    setOption,
    pending,
    setPending,
    receive,
    change,
  } = useBrowserReview(chat, api);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [watchActive, setWatchActive] = React.useState(false);
  const [unreadActive, setUnreadActive] = React.useState(false);
  const blocked = busy || watchActive || unreadActive;
  const supportedReview = browserSourceAvailable(caps, result?.target.source)
    ? result
    : null;
  const watchSource = supportedReview?.target.source ?? source;
  const run = useBrowserAction(setBusy, setError, t);
  const submit = (method, input) =>
    run(async () => {
      setPending(true);
      receive(await api[method](input));
    });
  const load = () =>
    loadBrowserAnswer(api, key, receive, {
      current: source,
      caps: setCaps,
      revision,
      source: setSource,
      chat: setReference,
      url: setBrowserUrl,
    });
  if (!api?.browserAnswerCapabilities) {
    return null;
  }
  return el(
    'details',
    {
      className: 'card col browser-answer-controls',
      'data-browser-answer-controls': true,
      onToggle: loadOnDisclosure(caps, run, load),
    },
    [
      el('summary', { key: 'title' }, t('browserAnswer.title')),
      el('p', { key: 'hint', className: 'meta' }, t('browserAnswer.hint')),
      busy
        ? el('p', { key: 'busy', role: 'status' }, t('common.loading'))
        : null,
      error ? el('p', { key: 'error', role: 'alert' }, error) : null,
      el(BrowserAnswerTarget, {
        key: 'target',
        caps,
        busy: blocked,
        source,
        setSource,
        reference,
        setReference,
        browserUrl,
        setBrowserUrl,
        change,
        inspect: () =>
          run(async () => {
            const value = await api.inspectBrowserAnswer({
              ...planning,
              source,
              chat: reference,
              ...(browserUrl ? { browserUrl } : {}),
            });
            setOption('');
            receive(value);
          }),
      }),
      el(BrowserUnreadControls, {
        key: 'unread',
        api,
        source,
        planning,
        remember,
        storageKey: scopedBrowserKey(
          `metaSovereign.browserUnread.${source}`,
          api.browserWorkerOrigin
        ),
        legacyStorageKey: `${key}.unread`,
        changed: setUnreadActive,
        available: unreadAvailable(caps, source),
        noticesAvailable: unreadAvailable(caps, source, 'unreadNoticeSources'),
        answersAvailable: unreadAvailable(caps, source, 'unreadAnswerSources'),
        formsAvailable: unreadAvailable(caps, source, 'unreadFormSources'),
        blocked: busy || watchActive,
        select: (id) => selectUnreadReview(api, id, setReference, receive),
      }),
      el(BrowserAnswerReview, {
        key: 'review',
        result: supportedReview,
        option,
        setOption,
        busy: blocked,
        pending,
        select: (input) => submit('selectBrowserAnswer', input),
        reply: (input) => submit('replyBrowserText', input),
        textAvailable: textAvailable(caps, result, api),
        run,
        api,
        receive,
      }),
      el(BrowserAnswerWatchControls, {
        key: 'watch',
        api,
        review: supportedReview,
        available: watchAvailable(caps, watchSource),
        noticeAvailable: noticeAvailable(caps, watchSource),
        enabled: Boolean(caps?.available),
        busy: busy || unreadActive,
        run,
        remember,
        storageKey: `${key}.watch`,
        changed: setWatchActive,
      }),
      el(ReloadBrowserCapabilities, {
        key: 'reload',
        busy,
        reload: () => run(load),
      }),
    ]
  );
};
