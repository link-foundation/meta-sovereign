import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ProgressBar } from '../../js/src/web/progress-bar.js';

const el = React.createElement;
const variant = (title, className, percent, label, inline = false) =>
  el('section', { className: 'card', key: title, 'aria-label': title }, [
    el('h2', { key: 'title' }, title),
    el(
      'div',
      { key: 'progress', className: inline ? 'attach-progress' : null },
      [
        el(ProgressBar, { key: 'meter', className, percent, label }),
        el('p', { key: 'summary' }, label),
      ]
    ),
  ]);

const Fixture = () => {
  const [delivery, setDelivery] = useState(68);
  return el('main', null, [
    variant(
      'Attachment upload',
      'attach-progress-bar',
      delivery,
      delivery === null ? 'Confirming delivery' : `Sending · ${delivery}%`,
      true
    ),
    variant('Account data export', 'export-bar', null, 'Preparing archive'),
    variant('Chat export', 'export-bar', 100, 'Archive ready'),
    variant('Channel boosts', 'boosts-bar', 50, '2 of 4 boosts'),
    el(
      'button',
      {
        key: 'action',
        type: 'button',
        onClick: () => setDelivery(delivery === null ? 88 : null),
      },
      'Advance transfer'
    ),
  ]);
};

createRoot(globalThis.document.getElementById('fixture')).render(el(Fixture));
