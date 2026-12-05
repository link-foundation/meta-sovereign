import React, { useState } from 'react';
import { useWorkspaceJob } from './workspace-job-state.js';
import { refreshLoginAttention } from './form-attention.js';

const el = React.createElement;
const failure = {
  'jobs-login-visible': 'jobLogin.visible',
  'jobs-login-retained-headless': 'jobLogin.retainedHeadless',
  'jobs-login-handoff-page': 'jobLogin.handoffPage',
};
const loginStatusKey = (status, code) =>
  status === 'failed' && code === 'jobs-login-retained-headless'
    ? 'jobLogin.retainedHeadless'
    : `jobLogin.${status}`;
const cannotOpen = (state, control, login) =>
  !control.known ||
  control.busy ||
  !!state.busy ||
  !state.browserValid ||
  login?.active === true ||
  state.capabilities?.manualLogin !== true;
export const useJobLogin = ({ api, values, remember, retentionSupported }) => {
  const [keep, setKeep] = useState(false);
  const [idleMinutes, setIdleMinutes] = useState('30');
  const timeout = Number(idleMinutes);
  const retain = retentionSupported && keep;
  const validTimeout =
    Number.isInteger(timeout) && timeout >= 1 && timeout <= 1440;
  const state = useWorkspaceJob({
    api,
    slot: values.browserSlot,
    prefix: 'vacancyLogin',
    member: 'login',
  });
  const act = (name, input) => {
    void state
      .execute(name, input)
      .catch(() => {})
      .finally(refreshLoginAttention);
  };
  return {
    ...state,
    keep: retain,
    setKeep,
    idleMinutes,
    setIdleMinutes,
    validTimeout,
    start: () => {
      if (retain && !validTimeout) {
        return;
      }
      remember?.(values);
      act('Open', {
        browserSlot: values.browserSlot,
        requestId: globalThis.crypto.randomUUID(),
        ...(values.mode === 'inherit'
          ? {}
          : { headless: values.mode === 'headless' }),
        ...(retain && { keepBrowserOpen: true, browserIdleTimeout: timeout }),
      });
    },
    release: () =>
      act('Release', {
        browserSlot: values.browserSlot,
        requestId: state.receipt?.login?.requestId,
      }),
    close: () =>
      act('Close', {
        browserSlot: values.browserSlot,
        ...(state.receipt?.login?.requestId
          ? { requestId: state.receipt.login.requestId }
          : {}),
      }),
    reload: () => {
      void state.refresh().catch(() => {});
    },
  };
};
const retentionSettings = (control, t, disabled) =>
  el('div', { key: 'retention', className: 'row' }, [
    el('label', { key: 'keep', className: 'row' }, [
      el('input', {
        key: 'input',
        type: 'checkbox',
        checked: control.keep,
        disabled,
        onChange: (event) => control.setKeep(event.target.checked),
      }),
      el('span', { key: 'label' }, t('jobLogin.keepOption')),
    ]),
    control.keep &&
      el('label', { key: 'idle', className: 'chat-form-field' }, [
        el(
          'span',
          { key: 'label', className: 'meta' },
          t('vacancy.browserIdleTimeout')
        ),
        el('input', {
          key: 'input',
          type: 'number',
          min: 1,
          max: 1440,
          step: 1,
          value: control.idleMinutes,
          disabled,
          'aria-invalid': !control.validTimeout,
          onChange: (event) => control.setIdleMinutes(event.target.value),
        }),
      ]),
  ]);
const idleSetting = (login, t) => {
  const ms = login?.browserIdleTimeoutMs ?? login?.retainedIdleTimeoutMs;
  if (!ms) {
    return null;
  }
  const inMinutes = ms % 60000 === 0;
  return el(
    'p',
    { key: 'idle', className: 'meta', 'data-job-login-idle': ms },
    t(inMinutes ? 'jobLogin.idleMinutes' : 'jobLogin.idleSeconds', {
      count: ms / (inMinutes ? 60000 : 1000),
    })
  );
};
export const JobLoginPanel = ({ state, t }) => {
  const control = state.jobLogin;
  if (
    !control ||
    (state.capabilities?.manualLogin !== true && !control.receipt?.login)
  ) {
    return null;
  }
  const login = control.receipt?.login;
  const canRelease =
    state.capabilities?.manualLoginRetention === true &&
    login?.state === 'browser-open' &&
    login.canRetainBrowser === true;
  const button = (key, action, disabled) =>
    el(
      'button',
      {
        key,
        type: 'button',
        onClick: action,
        disabled,
        'data-job-login-action': key,
      },
      t(`jobLogin.${key}`)
    );
  const status = control.known ? (login?.state ?? 'none') : 'unknown';
  return el(
    'section',
    {
      className: 'col',
      'data-job-login': true,
      'aria-label': t('jobLogin.title'),
    },
    [
      el('h3', { key: 'title' }, t('jobLogin.title')),
      el('p', { key: 'hint', className: 'meta' }, t('jobLogin.hint')),
      state.capabilities?.manualLoginRetention === true &&
        login?.active !== true &&
        retentionSettings(control, t, control.busy),
      el('div', { key: 'actions', className: 'row' }, [
        button(
          'open',
          control.start,
          cannotOpen(state, control, login) ||
            (control.keep && !control.validTimeout)
        ),
        button('close', control.close, control.busy || login?.active !== true),
        canRelease &&
          button('release', control.release, control.busy || !control.known),
        button('reload', control.reload, control.busy),
      ]),
      el(
        'p',
        { key: 'state', role: 'status', 'data-job-login-state': status },
        t(loginStatusKey(status, login?.code))
      ),
      control.known && idleSetting(login, t),
      canRelease &&
        control.error !== 'jobs-login-handoff-page' &&
        el(
          'p',
          { key: 'handoff', className: 'meta' },
          t('jobLogin.handoffPage')
        ),
      control.error
        ? el(
            'p',
            { key: 'error', role: 'alert' },
            t(failure[control.error] ?? 'jobLogin.error')
          )
        : null,
    ]
  );
};
