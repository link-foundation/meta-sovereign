import { useEffect, useRef, useState } from 'react';

/** Observe a slot-owned job without replay; stale contexts cannot publish receipts. */
export const useWorkspaceJob = ({
  api,
  slot,
  prefix,
  member,
  enabled = true,
  fallback = 'server-required',
}) => {
  const [state, setState] = useState({
    receipt: null,
    busy: false,
    error: null,
    known: false,
  });
  const scope = useRef(null);
  if (
    scope.current?.slot !== slot ||
    scope.current?.api !== api ||
    scope.current?.enabled !== enabled
  ) {
    scope.current = {
      slot,
      api,
      enabled,
      busy: false,
      polling: false,
      sequence: 0,
    };
  }
  const context = scope.current;
  const execute = async (name, input, background = false) => {
    if (
      !context.enabled ||
      context.busy ||
      scope.current !== context ||
      (background && context.polling)
    ) {
      return;
    }
    const sequence = ++context.sequence;
    const owner = background ? 'polling' : 'busy';
    context[owner] = true;
    if (!background) {
      setState((before) => ({
        ...before,
        context,
        busy: true,
        checking: name === 'Status',
        known: false,
        error: null,
      }));
    }
    try {
      const receipt = await api[`${prefix}${name}`](input);
      if (scope.current === context && sequence === context.sequence) {
        setState({ receipt, busy: false, error: null, known: true, context });
      }
      return receipt;
    } catch (error) {
      if (scope.current === context && sequence === context.sequence) {
        setState((before) => ({
          ...before,
          busy: false,
          checking: false,
          known: false,
          error: error.code ?? fallback,
        }));
      }
      throw error;
    } finally {
      context[owner] = false;
    }
  };
  const refresh = () => execute('Status', { browserSlot: slot });
  useEffect(() => {
    context.sequence++;
    setState({ receipt: null, busy: false, error: null, known: false });
    void refresh().catch(() => {});
    return () => {
      context.sequence++;
    };
  }, [slot, api, prefix, enabled]);
  const job = state.context === context ? state.receipt?.[member] : null;
  const active = job?.active === true || job?.phase === 'running';
  useEffect(() => {
    if (!active) {
      return;
    }
    const timer = globalThis.setInterval(() => {
      void execute('Status', { browserSlot: slot }, true).catch(() => {});
    }, 1500);
    return () => globalThis.clearInterval(timer);
  }, [active, slot, api, prefix]);
  return {
    ...(state.context === context
      ? state
      : { receipt: null, busy: false, error: null, known: false }),
    execute,
    refresh,
  };
};
