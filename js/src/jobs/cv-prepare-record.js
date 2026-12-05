import { browserName } from '../browser/policy.js';
import { resumeExportRequestId } from './resume-export-options.js';
import { resumeHash } from './resume-list.js';
import { jobsFailure } from './options.js';
import { assignmentVacancyUrl } from '../assignments/validation.js';

export const HH_ALIAS_EDITOR_SLOT = 'cv-aliases';
export const cvPrepareFailure = (code) =>
  jobsFailure(`cv-${code}`, 'Native CV preparation was not confirmed.');
export const cvPrepareIdentity = (input) => ({
  requestId: resumeExportRequestId(input.requestId),
  browserSlot: browserName(input.browserSlot ?? 'jobs'),
});
const numericRecordId = (id) =>
  typeof id === 'string' && /^\d{1,100}$/u.test(id);
export const resolvesCvAliasWorkplace = (input) =>
  input.reviewKind === undefined &&
  input.changeId?.includes(':jobs.') &&
  input.recordId === undefined &&
  input.openEditor === true &&
  input.observeSave === true &&
  input.observeExisting !== true &&
  input.refreshExportId !== undefined;
const recordMatchesChange = (input) =>
  input.changeId?.endsWith(':about') || input.operation === 'add'
    ? input.recordId === undefined
    : numericRecordId(input.recordId) || resolvesCvAliasWorkplace(input);
const editorOptions = ({
  browserSlot = 'jobs',
  editorBrowserSlot,
  openEditor,
  targetId,
}) => {
  if (openEditor !== undefined && typeof openEditor !== 'boolean') {
    throw cvPrepareFailure('options');
  }
  const editor =
    editorBrowserSlot === undefined && openEditor
      ? HH_ALIAS_EDITOR_SLOT
      : editorBrowserSlot;
  if (editor === undefined) {
    return {};
  }
  const slot = browserName(editor);
  if (
    slot === browserSlot ||
    (openEditor && (slot !== HH_ALIAS_EDITOR_SLOT || targetId !== undefined))
  ) {
    throw cvPrepareFailure('options');
  }
  return {
    editorBrowserSlot: slot,
    ...(openEditor && { openEditor: true }),
  };
};
const applicationReviewOptions = (input) => {
  const bilingual = input.reviewKind === 'application-bilingual';
  if (!bilingual && input.reviewKind !== 'application-alias') {
    if (
      input.applicationUrl !== undefined ||
      input.applicationRequestId !== undefined ||
      (input.editorBrowserSlot !== undefined && input.openEditor !== true)
    ) {
      throw cvPrepareFailure('options');
    }
    return {};
  }
  if (
    input.observeSave !== true ||
    (bilingual
      ? input.openEditor !== true
      : !input.changeId?.endsWith(':about'))
  ) {
    throw cvPrepareFailure('options');
  }
  return {
    reviewKind: input.reviewKind,
    applicationUrl: assignmentVacancyUrl(input.applicationUrl),
    applicationRequestId: resumeExportRequestId(input.applicationRequestId),
  };
};
export const cvPrepareOptions = (input, { stored = false } = {}) => {
  const workplace = input.reviewKind === 'workplace';
  const changePattern = workplace
    ? /^(?:ru|en):workplace$/u
    : /^(?:ru|en):(?:about|jobs\.(?:0|[1-9]\d{0,2})\.description)$/u;
  if (
    typeof input.changeId !== 'string' ||
    (input.observeSave !== undefined &&
      typeof input.observeSave !== 'boolean') ||
    (input.observeSave === true &&
      workplace &&
      input.operation !== undefined) ||
    (input.observeExisting !== undefined &&
      typeof input.observeExisting !== 'boolean') ||
    (input.observeExisting === true && input.observeSave !== true) ||
    (input.refreshExportId !== undefined &&
      (input.observeSave !== true ||
        (input.reviewKind !== undefined &&
          input.reviewKind !== 'application-bilingual'))) ||
    (input.openEditor === true && input.observeSave !== true) ||
    (input.reviewKind !== undefined &&
      !workplace &&
      input.reviewKind !== 'application-alias' &&
      input.reviewKind !== 'application-bilingual') ||
    (input.operation !== undefined &&
      (!workplace ||
        (input.operation !== 'add' &&
          !(stored && input.operation === 'copy')))) ||
    !/^[a-f\d]{64}$/u.test(input.fingerprint ?? '') ||
    !changePattern.test(input.changeId ?? '') ||
    !recordMatchesChange(input) ||
    (input.targetId !== undefined &&
      !/^[a-zA-Z\d]{1,100}$/u.test(input.targetId))
  ) {
    throw cvPrepareFailure('options');
  }
  return {
    ...cvPrepareIdentity(input),
    fingerprint: input.fingerprint,
    changeId: input.changeId,
    ...(workplace ? { reviewKind: 'workplace' } : {}),
    ...applicationReviewOptions(input),
    ...(input.refreshExportId !== undefined && {
      refreshExportId: resumeExportRequestId(input.refreshExportId),
    }),
    ...editorOptions(input),
    ...(input.observeSave ? { observeSave: true } : {}),
    ...(input.observeExisting ? { observeExisting: true } : {}),
    ...(input.operation === 'add' ? { operation: 'add' } : {}),
    ...(input.recordId ? { recordId: input.recordId } : {}),
    ...(input.targetId ? { targetId: input.targetId } : {}),
  };
};
const activeStates = [
  'starting',
  'waiting-login',
  'opening',
  'preparing',
  'awaiting-save',
  'verifying',
];
export const cvPreparationActive = (state) => activeStates.includes(state);
const completedObservationStates = [
  'saved',
  'save-unconfirmed',
  'observation-stopped',
  'owner-cancelled',
];
const observationStates = new Set([
  'awaiting-save',
  'verifying',
  ...completedObservationStates,
]);
const states = [
  ...activeStates,
  ...completedObservationStates,
  'prepared',
  'failed',
  'uncertain',
  'interrupted',
];
const preparationHash = (raw) =>
  raw.hash === null && ['starting', 'failed', 'interrupted'].includes(raw.state)
    ? null
    : resumeHash(raw.hash);
const validReceipt = (raw) =>
  raw.version === 1 &&
  raw.providerSaved === (raw.state === 'saved') &&
  Number.isFinite(Date.parse(raw.startedAt)) &&
  Number.isFinite(Date.parse(raw.updatedAt));
const cancelledPreparation = (raw, input) => {
  const identity = cvPrepareIdentity(raw);
  if (
    !validReceipt(raw) ||
    raw.hash !== null ||
    raw.language !== null ||
    raw.ownerSave !== undefined ||
    raw.code !== 'jobs-cv-cancelled' ||
    ['requestId', 'browserSlot'].some(
      (key) => input[key] !== undefined && input[key] !== identity[key]
    )
  ) {
    throw cvPrepareFailure('state');
  }
  return {
    preparation: {
      ...identity,
      version: 1,
      state: 'cancelled',
      providerSaved: false,
      hash: null,
      language: null,
      code: raw.code,
      startedAt: raw.startedAt,
      updatedAt: raw.updatedAt,
    },
  };
};
const confirmedOwnerSave = (raw) => {
  const receipt = raw.ownerSave;
  if (raw.state !== 'saved') {
    if (receipt !== undefined) {
      throw cvPrepareFailure('state');
    }
    return {};
  }
  if (
    !receipt ||
    typeof receipt.savedAt !== 'string' ||
    !Number.isFinite(Date.parse(receipt.savedAt)) ||
    typeof receipt.proposalRetained !== 'boolean' ||
    !Array.isArray(receipt.exports) ||
    !receipt.exports.length ||
    receipt.exports.length > 100
  ) {
    throw cvPrepareFailure('state');
  }
  const exports = receipt.exports.map(({ hash, sha256 }) => {
    if (!/^[a-f0-9]{64}$/u.test(sha256 ?? '')) {
      throw cvPrepareFailure('state');
    }
    return { hash: resumeHash(hash), sha256 };
  });
  const hashes = new Set(exports.map(({ hash }) => hash));
  if (hashes.size !== exports.length || !hashes.has(raw.hash)) {
    throw cvPrepareFailure('state');
  }
  return {
    ownerSave: {
      savedAt: receipt.savedAt,
      proposalRetained: receipt.proposalRetained,
      exports,
    },
  };
};

const confirmedRefreshExport = (raw, options) => {
  if (raw.refreshExport === undefined) {
    return {};
  }
  const { state, code } = raw.refreshExport ?? {};
  if (
    !options.refreshExportId ||
    !raw.providerSaved ||
    !['starting', 'started', 'failed', 'interrupted'].includes(state) ||
    (state === 'failed'
      ? !/^jobs-[a-z\d-]+$/u.test(code ?? '')
      : code !== undefined)
  ) {
    throw cvPrepareFailure('state');
  }
  return { refreshExport: { state, ...(code && { code }) } };
};

const preparedResult = (raw, input) => {
  const options = cvPrepareOptions(raw ?? {}, { stored: true });
  if (
    !validReceipt(raw) ||
    !states.includes(raw.state) ||
    (observationStates.has(raw.state) && !options.observeSave) ||
    (raw.state === 'waiting-login' && !options.openEditor) ||
    !['ru', 'en'].includes(raw.language) ||
    !raw.changeId.startsWith(`${raw.language}:`) ||
    (raw.resolvedRecordId !== undefined &&
      (!resolvesCvAliasWorkplace(options) ||
        !numericRecordId(raw.resolvedRecordId))) ||
    (resolvesCvAliasWorkplace(options) &&
      observationStates.has(raw.state) &&
      raw.state !== 'observation-stopped' &&
      raw.resolvedRecordId === undefined) ||
    (raw.code !== null && !/^jobs-[a-z\d-]+$/u.test(raw.code))
  ) {
    throw cvPrepareFailure('state');
  }
  if (
    [
      'requestId',
      'browserSlot',
      'fingerprint',
      'changeId',
      'targetId',
      'recordId',
      'reviewKind',
      'applicationUrl',
      'applicationRequestId',
      'editorBrowserSlot',
      'refreshExportId',
    ].some((key) => input[key] !== undefined && input[key] !== options[key]) ||
    (input.openEditor !== undefined &&
      input.openEditor !== Boolean(options.openEditor)) ||
    (input.operation !== undefined && input.operation !== raw.operation) ||
    (input.observeSave !== undefined &&
      input.observeSave !== Boolean(options.observeSave)) ||
    (input.observeExisting !== undefined &&
      input.observeExisting !== Boolean(options.observeExisting))
  ) {
    throw cvPrepareFailure('state');
  }
  return {
    preparation: {
      ...options,
      ...(raw.resolvedRecordId && { resolvedRecordId: raw.resolvedRecordId }),
      ...(raw.operation === 'copy' ? { operation: raw.operation } : {}),
      version: 1,
      hash: preparationHash(raw),
      language: raw.language,
      state: raw.state,
      code: raw.code,
      providerSaved: raw.providerSaved,
      ...confirmedOwnerSave(raw),
      ...confirmedRefreshExport(raw, options),
      startedAt: raw.startedAt,
      updatedAt: raw.updatedAt,
    },
  };
};
export const cvPrepareResult = (raw, input = {}) => {
  if (raw === null) {
    return { preparation: null };
  }
  return raw?.state === 'cancelled'
    ? cancelledPreparation(raw, input)
    : preparedResult(raw, input);
};

export const cvPrepareReply = (raw, input) => {
  if (
    !raw ||
    !Object.hasOwn(raw, 'preparation') ||
    Object.hasOwn(raw, 'cancellation')
  ) {
    throw cvPrepareFailure('state');
  }
  return cvPrepareResult(raw.preparation, input);
};

export const cvPrepareStatus = (answer, isRunning) => {
  const { preparation } = answer;
  if (!isRunning && cvPreparationActive(preparation?.state)) {
    return {
      preparation: {
        ...preparation,
        state: 'interrupted',
        code: 'jobs-cv-interrupted',
      },
    };
  }
  if (
    preparation?.providerSaved &&
    preparation.refreshExportId &&
    !preparation.refreshExport
  ) {
    return {
      preparation: {
        ...preparation,
        refreshExport:
          preparation.code === 'jobs-cv-editor-release'
            ? { state: 'failed', code: preparation.code }
            : { state: isRunning ? 'starting' : 'interrupted' },
      },
    };
  }
  return answer;
};
