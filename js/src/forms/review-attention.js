import { formFailure as failure } from './options.js';
import { bindAttentionPage } from '../automation/attention-foreground.js';
import { FORM_ASSIGNMENT_ATTENTION } from '../automation/attention-policy.js';
import { assignmentState } from './assignment-store.js';

const liveReview = (record) =>
  record.state === 'open' &&
  !record.cancelled &&
  !record.browser?.page?.isClosed?.();

const reviewNotice = (record, fields) => {
  const { page, policy } = record.browser;
  return bindAttentionPage(
    {
      id: record.id,
      browserSlot: record.slot,
      ...fields,
      focusAvailable:
        policy?.headless === false && typeof page?.bringToFront === 'function',
    },
    page
  );
};

const waitingAttention = (record, now) => {
  const result = record.lastPrefill?.result;
  const wait = result?.wait;
  if (
    !liveReview(record) ||
    !record.task ||
    result?.state !== 'waiting-owner' ||
    !result.requestId ||
    wait?.kind !== 'captcha' ||
    !(Date.parse(wait.expiresAt) > now)
  ) {
    return null;
  }
  return reviewNotice(record, {
    requestId: result.requestId,
    kind: wait.kind,
    startedAt: wait.startedAt,
    expiresAt: wait.expiresAt,
  });
};

const currentAssignmentPlan = (record, now) => {
  const plan = record.reviewPlan;
  return liveReview(record) &&
    !record.task &&
    plan?.expiresAt > now &&
    plan.proposed.planning.assignment?.state === 'needs-repository' &&
    record.browser.page?.url?.() === plan.inspection.url
    ? plan
    : null;
};

const assignmentAttention = async (store, record, now, requestId) => {
  const plan = currentAssignmentPlan(record, now());
  if (!plan || (requestId !== undefined && requestId !== plan.id)) {
    return null;
  }
  const expected = plan.proposed.planning.assignment;
  try {
    const saved = assignmentState(await store.get(expected.id));
    if (
      saved?.state !== 'needs-repository' ||
      saved.revision !== expected.revision ||
      saved.formUrl !== expected.formUrl ||
      currentAssignmentPlan(record, now()) !== plan
    ) {
      return null;
    }
    return reviewNotice(record, {
      kind: FORM_ASSIGNMENT_ATTENTION,
      requestId: plan.id,
      startedAt: new Date(plan.createdAt).toISOString(),
      expiresAt: new Date(plan.expiresAt).toISOString(),
    });
  } catch {
    return null;
  }
};

export const reviewAttention = (records, observedAt) => ({
  ok: true,
  attention: [...records]
    .map((record) => waitingAttention(record, observedAt))
    .filter(Boolean),
});

export const reviewOwnerAttention = async (store, records, now) => {
  const active = [...records];
  const assignments = await Promise.all(
    active.map((record) => assignmentAttention(store, record, now))
  );
  const result = reviewAttention(active, now());
  result.attention.push(...assignments.filter(Boolean));
  return result;
};

const attentionEnded = () =>
  failure(
    'form-attention-ended',
    'This review is no longer waiting for that request.'
  );

export const checkAttentionFocus = async (store, record, requestId, now) => {
  const current =
    waitingAttention(record, now()) ??
    (await assignmentAttention(store, record, now, requestId));
  if (!current || current.requestId !== requestId) {
    throw attentionEnded();
  }
  if (!current.focusAvailable) {
    throw failure(
      'form-focus-unavailable',
      'This browser cannot focus a review window.'
    );
  }
  if (current.kind === FORM_ASSIGNMENT_ATTENTION) {
    const plan = currentAssignmentPlan(record, now());
    if (plan?.id !== requestId) {
      throw attentionEnded();
    }
    await plan.targets.check();
    if (!(await assignmentAttention(store, record, now, requestId))) {
      throw attentionEnded();
    }
  }
};
