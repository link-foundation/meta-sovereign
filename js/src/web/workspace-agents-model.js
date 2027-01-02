// Replay only completed turns from this thread. Never resume arbitrary CLI
// sessions or forward drafts from another conversation.
export const agentPrompt = ({ turns, draft }) => {
  if (!turns.length) {
    return draft;
  }
  return JSON.stringify({
    history: turns.map(({ question, reply }) => ({ question, reply })),
    question: draft,
  });
};

export const newAgentThread = (draft = '') => ({
  draft,
  tool: '',
  model: '',
  turns: [],
  pending: '',
  error: '',
});

export const startAgentTurn = (thread) => ({
  ...thread,
  pending: thread.draft,
  error: '',
  draft: '',
});

export const finishAgentTurn = (thread, reply, error) => {
  const question = thread.pending;
  if (!reply) {
    return {
      ...thread,
      error,
      pending: '',
      draft: [question, thread.draft].filter(Boolean).join('\n\n'),
    };
  }
  return {
    ...thread,
    turns: [...thread.turns, { question, reply }],
    pending: '',
  };
};
