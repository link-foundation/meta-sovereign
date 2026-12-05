import { randomUUID } from 'node:crypto';
import { applicationBilingualChange } from '../jobs/cv-application-evidence.js';
import { sameCvReviewApplication } from '../jobs/cv-technology-result.js';
import { cvPrepareFailure } from '../jobs/cv-prepare-record.js';
import { jobsFailure } from '../jobs/options.js';

export const APPLICATION_CV_COMMANDS = [
  'cv-review',
  'cv-draft <ru-export-id> <ru-hash> <en-export-id> <en-hash>',
  'cv-approve-draft <review-fingerprint> <change-id>[,<change-id>...]',
  'cv-prepare <review-fingerprint> <change-id> [record-id] [--refresh=<export-id>]',
  'cv-observe-existing <review-fingerprint> <change-id> [record-id] [--refresh=<export-id>]',
  'cv-status <preparation-id>',
  'cv-stop <preparation-id>',
  'cv-export-pair <preparation-id> [export-id]',
  'cv-export-status <export-id>',
  'cv-export-stop <export-id>',
  'cv-evidence <export-id> <review-fingerprint>',
  'cv-replan <export-id>',
  'cv-approve <export-id> <change-id>[,<change-id>...] [review-fingerprint]',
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
    (!review.application ||
      sameCvReviewApplication(review.application, receipt)) &&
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
  const readReview = (receipt) =>
    service['technology-review-stored']({ browserSlot: receipt.browserSlot });
  const prepare = (
    [fingerprint, changeId, ...args],
    receipt,
    observeExisting
  ) => {
    const refresh = args.at(-1)?.startsWith('--refresh=') ? args.pop() : null;
    if (args.length > 1) {
      throw jobsFailure('application-command', 'Use a listed CV command.');
    }
    return service['cv-prepare']({
      ...applicationScope(receipt),
      requestId: randomUUID(),
      reviewKind: 'application-bilingual',
      fingerprint,
      changeId,
      recordId: args[0],
      openEditor: true,
      observeSave: true,
      ...(observeExisting && { observeExisting: true }),
      ...(refresh && { refreshExportId: refresh.slice('--refresh='.length) }),
    });
  };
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
  const exportOperation = (operation, requestId, receipt) =>
    service[`resume-export-${operation}`](
      { requestId },
      applicationScope(receipt)
    );
  const handlers = {
    'cv-review': [
      0,
      0,
      async (_, receipt) => {
        const record = await readReview(receipt);
        return { ...record, applicable: applicableChanges(record, receipt) };
      },
    ],
    'cv-draft': [
      4,
      4,
      async ([ruId, ruHash, enId, enHash], { url, requestId, browserSlot }) => {
        const { revision } = await service['technology-catalog']();
        return service['technology-review']({
          browserSlot,
          revision,
          application: { url, requestId },
          exports: [
            { exportId: ruId, hash: ruHash },
            { exportId: enId, hash: enHash },
          ],
        });
      },
    ],
    'cv-approve-draft': [
      2,
      2,
      ([fingerprint, selected], { url, requestId, browserSlot }) =>
        service['technology-review-save']({
          browserSlot,
          application: { url, requestId },
          fingerprint,
          selected: selected.split(','),
        }),
    ],
    'cv-prepare': [2, 4, (args, receipt) => prepare(args, receipt, false)],
    'cv-observe-existing': [
      2,
      4,
      (args, receipt) => prepare(args, receipt, true),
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
      2,
      async ([applicationPreparation, requestId = randomUUID()], receipt) => {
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
        return service['resume-export']({
          requestId,
          browserSlot: receipt.browserSlot,
          applicationPreparation,
          refreshReview: review.fingerprint,
          resumes: review.sources.map(({ identity }) => identity.hash),
          formats: ['html'],
        });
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
    'cv-evidence': [
      2,
      2,
      async ([applicationExport, fingerprint], receipt) => {
        const { reviewRefresh } = await exportOperation(
          'status',
          applicationExport,
          receipt
        );
        if (reviewRefresh?.state !== 'rebuilt') {
          throw exportConflict();
        }
        return service['technology-review-evidence'](
          { browserSlot: receipt.browserSlot, fingerprint },
          {
            requestId: applicationExport,
            fingerprint: reviewRefresh.fingerprint,
          }
        );
      },
    ],
    'cv-replan': [
      1,
      1,
      async ([applicationExport], receipt) => {
        await exportOperation('status', applicationExport, receipt);
        return service['technology-review-replan']({
          browserSlot: receipt.browserSlot,
          applicationExport,
        });
      },
    ],
    'cv-approve': [
      2,
      3,
      async ([applicationExport, selected, fingerprint], receipt) => {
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
          fingerprint: fingerprint ?? reviewRefresh.fingerprint,
          selected: selected.split(','),
        });
      },
    ],
  };
  return (action, receipt) => {
    if (!action.startsWith('cv-')) {
      return null;
    }
    if (action.length > 16000) {
      throw jobsFailure('application-command', 'Use a listed CV command.');
    }
    const [name, ...args] = action.split(/\s+/u, 6);
    const handler = Object.hasOwn(handlers, name) && handlers[name];
    if (!handler) {
      return null;
    }
    const [min, max, invoke] = handler;
    if (args.length < min || args.length > max) {
      throw jobsFailure('application-command', 'Use a listed CV command.');
    }
    return invoke(args, receipt);
  };
};
