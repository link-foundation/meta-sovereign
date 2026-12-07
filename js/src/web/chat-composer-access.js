import React from 'react';
import { TopicClosedBar, topicClosedFor } from './chat-topic-admin.js';
import { useT } from './i18n.js';

const el = React.createElement;

const ReadOnlyBar = ({ label, marker }) => {
  const t = useT();
  return el(
    'div',
    { className: 'topic-closed-bar', role: 'status', [marker]: '' },
    t(label)
  );
};

/** Render the composer only when the current conversation accepts writes. */
export const ComposerOrClosed = ({ composer, state, api, keys }) => {
  if (state.current.xPublicThread) {
    return el(ReadOnlyBar, {
      label: 'chat.x.publicThread',
      marker: 'data-x-public-thread',
    });
  }
  if (state.current.hhRecordingOnly) {
    return el(ReadOnlyBar, {
      label: 'chat.hh.recordingOnly',
      marker: 'data-hh-recording-only',
    });
  }
  return topicClosedFor(state.forum?.open, state.info)
    ? el(TopicClosedBar)
    : el(composer, { state, api, keys });
};
