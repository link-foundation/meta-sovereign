import { randomUUID } from 'node:crypto';
import { applicationBilingualChange } from '../jobs/cv-application-evidence.js';
import { cvPrepareFailure } from '../jobs/cv-prepare-record.js';
import { jobsFailure } from '../jobs/options.js';

export const APPLICATION_CV_COMMANDS = [
  'cv-review',
  'cv-prepare <review-fingerprint> <change-id> [record-id]',
  'cv-status <preparation-id>',
  'cv-stop <preparation-id>',
  'cv-export-pair <preparation-id>',
  'cv-export-status <export-id>',
  'cv-export-stop <export-id>',
  'cv-approve <export-id> <change-id>[,<change-id>...]',
];

const applicationScope = ({ url, requestId, browserSlot }) => ({
  applicationUrl: url,
  applicationRequestId: requestId,
  browserSlot,
});
const exportConflict = () =>
  jobsFailure('export-conflict', 'Use an export from this application.');

const applicableChanges = ({ review, refreshAfter }, receipt) => {
  const { active, testMode, collectVacancies, resumeAliases } = receipt;
  return review?.status === 'reviewed' &&
    !refreshAfter &&
    active &&
    !testMode &&
    collectVacancies &&
    resumeAliases?.state === 'review'
    ? review.report.changes.filter(
        (change) =>
          review.selected.includes(change.id) &&
          applicationBilingualChange(review, change, resumeAliases)
      )
    : [];
};

/** Reuse the service and its owned application while the prompt remains open. */
export const applicationCvControl = (service) => {
  const exports = new Map();
  const readReview = (receipt) =>
    service['technology-review-stored']({ browserSlot: receipt.browserSlot });
  const preparationStatus = async (requestId, receipt) => {
    const scope = applicationScope(receipt);
    const result = await service['cv-prepare-status']({
      requestId,
      browserSlot: scope.browserSlot,
    });
    const { preparation } = result;
    if (
      preparation?.reviewKind !== 'application-bilingual' ||
      preparation.applicationUrl !== scope.applicationUrl ||
      preparation.applicationRequestId !== scope.applicationRequestId ||
      preparation.browserSlot !== scope.browserSlot
    ) {
      throw cvPrepareFailure('conflict');
    }
    return result;
  };
  const exportOperation = (operation, requestId, receipt) => {
    const scope = exports.get(requestId);
    if (
      !scope ||
      scope.applicationRequestId !== receipt.requestId ||
      scope.applicationUrl !== receipt.url ||
      scope.browserSlot !== receipt.browserSlot
    ) {
      throw exportConflict();
    }
    return service[`resume-export-${operation}`]({ requestId });
  };
  const handlers = {
    'cv-review': [
      0,
      0,
      async (_, receipt) => {
        const record = await readReview(receipt);
        return { ...record, applicable: applicableChanges(record, receipt) };
      },
    ],
    'cv-prepare': [
      2,
      3,
      ([fingerprint, changeId, recordId], receipt) =>
        service['cv-prepare']({
          ...applicationScope(receipt),
          requestId: randomUUID(),
          reviewKind: 'application-bilingual',
          fingerprint,
          changeId,
          recordId,
          openEditor: true,
          observeSave: true,
        }),
    ],
    'cv-status': [
      1,
      1,
      ([requestId], receipt) => preparationStatus(requestId, receipt),
    ],
    'cv-stop': [
      1,
      1,
      async ([requestId], receipt) => {
        await preparationStatus(requestId, receipt);
        return service['cv-prepare-cancel']({
          requestId,
          browserSlot: receipt.browserSlot,
        });
      },
    ],
    'cv-export-pair': [
      1,
      1,
      async ([applicationPreparation], receipt) => {
        const { preparation } = await preparationStatus(
          applicationPreparation,
          receipt
        );
        const { review, refreshAfter } = await readReview(receipt);
        if (
          !preparation.providerSaved ||
          !refreshAfter ||
          review?.fingerprint !== preparation.fingerprint
        ) {
          throw exportConflict();
        }
        const requestId = randomUUID();
        const job = await service['resume-export']({
          requestId,
          browserSlot: receipt.browserSlot,
          applicationPreparation,
          refreshReview: review.fingerprint,
          resumes: review.sources.map(({ identity }) => identity.hash),
          formats: ['html'],
        });
        exports.set(requestId, applicationScope(receipt));
        return job;
      },
    ],
    'cv-export-status': [
      1,
      1,
      ([requestId], receipt) => exportOperation('status', requestId, receipt),
    ],
    'cv-export-stop': [
      1,
      1,
      ([requestId], receipt) => exportOperation('cancel', requestId, receipt),
    ],
    'cv-approve': [
      2,
      2,
      async ([applicationExport, selected], receipt) => {
        const { reviewRefresh } = await exportOperation(
          'status',
          applicationExport,
          receipt
        );
        if (reviewRefresh?.state !== 'rebuilt') {
          throw exportConflict();
        }
        return service['technology-review-save']({
          browserSlot: receipt.browserSlot,
          applicationExport,
          fingerprint: reviewRefresh.fingerprint,
          selected: selected.split(','),
        });
      },
    ],
  };
  return (action, receipt) => {
    if (!action.startsWith('cv-')) {
      return null;
    }
    const [name, ...args] = action.split(/\s+/u, 5);
    const handler = Object.hasOwn(handlers, name) && handlers[name];
    if (!handler) {
      return null;
    }
    const [min, max, invoke] = handler;
    if (args.length < min || args.length > max || action.length > 16000) {
      throw jobsFailure('application-command', 'Use a listed CV command.');
    }
    return invoke(args, receipt);
  };
};
