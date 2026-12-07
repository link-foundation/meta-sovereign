import React, { useId, useLayoutEffect, useState } from 'react';
import { CONTROL_KIND_SPECS } from '@link-foundation/ui-components/controls';
import { UiView, propOf } from '@link-foundation/ui-react';
import { createStore } from '@link-foundation/ui-store/memory';

const kinds = { progress: CONTROL_KIND_SPECS.progress };

export const boundedPercent = (value) =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.min(100, Math.max(0, value))
    : null;

/** Unknown progress stays unknown; byte transfers never round up to complete. */
export const transferPercent = (fraction) => {
  const percent = boundedPercent(
    typeof fraction === 'number' ? fraction * 100 : null
  );
  if (percent === null) {
    return null;
  }
  // Correct binary floating-point noise (0.29 * 100), while reserving
  // 100% for a measured complete transfer.
  return fraction < 1 ? Math.min(99, Math.floor(percent + 1e-9)) : 100;
};

export const countPercent = (done, total) =>
  Number.isFinite(done) && Number.isFinite(total) && total > 0
    ? boundedPercent(Math.round((done / total) * 100))
    : null;

export const ProgressBar = ({ percent, label, className = '' }) => {
  const id = useId();
  const labelText = String(label ?? '');
  const value = boundedPercent(percent)?.toString();
  const [store] = useState(() =>
    createStore({
      historyLimit: 0,
      document: {
        roots: [
          {
            id,
            kind: 'progress',
            properties: [
              { name: 'label', values: [labelText] },
              { name: 'value', values: value === undefined ? [] : [value] },
            ],
          },
        ],
      },
    })
  );

  // Patch the mounted control so changing counts keeps its accessible node.
  useLayoutEffect(() => {
    const progress = store.get(id);
    store.transaction(() => {
      if (propOf(progress, 'label')[0] !== labelText) {
        store.setProp(id, 'label', [labelText]);
      }
      if (propOf(progress, 'value')[0] !== value) {
        store.setProp(id, 'value', value === undefined ? [] : [value]);
      }
    });
  }, [store, id, labelText, value]);

  return React.createElement(UiView, {
    store,
    kinds,
    className: `progress-meter ${className}`.trim(),
    ssr: typeof globalThis.document === 'undefined',
  });
};
