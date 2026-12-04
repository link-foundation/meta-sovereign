import { createApplicationCommands } from './application-command.js';
import { createVacancyService } from '../jobs/service.js';
import { defaultStoreDir } from '../storage/app-directory.js';
import { encodeWire, decodeWire } from '../transport/lino.js';
import { randomUUID } from 'node:crypto';
import { typedFlag } from './lino-args.js';
import { foregroundResumeExport } from './resume-export-command.js';
import { technologyCommandInput } from './technology-command.js';
import { foregroundCvPreparation } from './cv-prepare-command.js';
import { foregroundCvWatch } from './cv-watch-command.js';
import { foregroundJobLogin } from './job-login-command.js';
import { cvTranslationCommandInput } from './cv-translation-command.js';
import { cvWorkplaceCommandInput } from './cv-workplace-command.js';
import { foregroundVacancyDiscovery } from './discovery-command.js';
import {
  vacancyArchiveConfiguration,
  vacancyCollectionConfiguration,
} from './application-configuration.js';
import {
  cvPublicationCommandInput,
  foregroundCvPublication,
} from './cv-publication-command.js';

const translationIncomplete = (result) =>
  result.comparison?.state !== 'completed' ||
  result.comparison.rows.some((row) => !row.chosen);
const vacancyCommandExit = (operation, result) =>
  (operation === 'discovery-start' &&
    result.discovery?.phase !== 'completed') ||
  (operation === 'resume-export' &&
    (result.state !== 'completed' ||
      result.reviewRefresh?.state === 'failed')) ||
  (operation === 'cv-publish' &&
    !['published', 'unchanged'].includes(result.publication?.state)) ||
  (operation === 'cv-prepare' &&
    !['prepared', 'saved'].includes(result.preparation?.state)) ||
  (operation === 'cv-workplace-queue-prepare' &&
    result.preparation?.ownerSave?.proposalRetained !== true) ||
  (operation === 'cv-translate' && translationIncomplete(result))
    ? 1
    : 0;

export { VACANCY_HELP } from './help.js';

const discoveryCommandSettings = async (operation, args, configuration) => ({
  collectVacancies:
    operation === 'discovery-start'
      ? await vacancyCollectionConfiguration(args, configuration)
      : undefined,
  salaryConfig: args['salary-config']
    ? decodeWire(args['salary-config'])
    : undefined,
  salaryLadder:
    typedFlag(args, 'no-salary-ladder', 'boolean') === true ? false : undefined,
});
const vacancyOperations = [
  'search',
  'login-open',
  'login-status',
  'login-close',
  'discovery-start',
  'discovery-status',
  'discovery-stop',
  'collect',
  'stored',
  'choices-stored',
  'skips-stored',
  'questions-stored',
  'question-change',
  'skip-clear',
  'choice-save',
  'choice-clear',
  'resumes',
  'resumes-stored',
  'resume-export',
  'resume-export-status',
  'resume-export-cancel',
  'resume-exports-stored',
  'technology-catalog',
  'technology-catalog-save',
  'technology-analyze',
  'technology-analysis-stored',
  'technology-review',
  'technology-review-stored',
  'technology-review-save',
  'cv-watch',
  'cv-watch-status',
  'cv-watch-stop',
  'cv-snapshots',
  'cv-publish-plan',
  'cv-publish',
  'cv-publish-status',
  'cv-workplace-membership',
  'cv-workplace-source',
  'cv-workplace-dictionaries',
  'cv-workplace-plan',
  'cv-workplace-plan-stored',
  'cv-workplace-review',
  'cv-workplace-queue',
  'cv-workplace-queue-add',
  'cv-workplace-queue-prepare',
  'cv-prepare',
  'cv-prepare-status',
  'cv-prepare-cancel',
  'application-alias-review',
  'cv-translate',
  'cv-translation-status',
  'cv-translation-cancel',
];
export const createVacancyCommands = ({
  openStore,
  readLoginInput,
  applicationConfiguration,
  ...options
}) =>
  Object.assign(
    createApplicationCommands({
      openStore,
      applicationConfiguration,
      ...options,
    }),
    Object.fromEntries(
      vacancyOperations.map((operation) => [
        `vacancies-${operation}`,
        async (args, log) => {
          const input = operation.startsWith('cv-publish')
            ? cvPublicationCommandInput(operation, args)
            : [
                  'cv-translate',
                  'cv-translation-status',
                  'cv-translation-cancel',
                ].includes(operation)
              ? await cvTranslationCommandInput(operation, args)
              : operation.startsWith('technology-')
                ? await technologyCommandInput(operation, args)
                : operation.startsWith('cv-workplace-')
                  ? await cvWorkplaceCommandInput(operation, args)
                  : {
                      ...Object.fromEntries(
                        [
                          'query',
                          'resume',
                          'area',
                          'currency',
                          'order',
                          'url',
                          'title',
                          'state',
                          'revision',
                          'reason',
                          'action',
                          'question',
                          'mode',
                          'note',
                        ].map((key) => [key, args[key]])
                      ),
                      ...Object.fromEntries(
                        ['remote', 'refresh', 'headless', 'all'].map((key) => [
                          key,
                          typedFlag(args, key, 'boolean'),
                        ])
                      ),
                      salary: typedFlag(args, 'salary', 'number'),
                      ...(await discoveryCommandSettings(
                        operation,
                        args,
                        applicationConfiguration
                      )),
                      skipResponded: typedFlag(
                        args,
                        'skip-responded',
                        'boolean'
                      ),
                      excludeText: args['exclude-text'],
                      entryId: args['entry-id'],
                      page: typedFlag(args, 'page', 'number'),
                      browserSlot: args['browser-slot'],
                      resumeLanguage: args['resume-language'],
                      requestId:
                        args['request-id'] ??
                        ([
                          'resume-export',
                          'login-open',
                          'cv-watch',
                          'cv-prepare',
                          'discovery-start',
                        ].includes(operation)
                          ? randomUUID()
                          : undefined),
                      durationMs: typedFlag(args, 'duration-ms', 'number'),
                      maxPages: typedFlag(args, 'max-pages', 'number'),
                      maxVacancies: typedFlag(args, 'max-vacancies', 'number'),
                      targetId: args['target-id'],
                      fingerprint: args.fingerprint,
                      changeId: args['change-id'],
                      observeSave: typedFlag(args, 'observe-save', 'boolean'),
                      observeExisting: typedFlag(
                        args,
                        'observe-existing',
                        'boolean'
                      ),
                      recordId: args['record-id'],
                      reviewKind: args['review-kind'],
                      applicationUrl: args['application-url'],
                      applicationRequestId: args['application-request-id'],
                      editorBrowserSlot: args['editor-browser-slot'],
                      openEditor: typedFlag(args, 'open-editor', 'boolean'),
                      ...(operation === 'resume-export' &&
                        args.resumes !== undefined && {
                          resumes: String(args.resumes)
                            .split(',')
                            .map((hash) => hash.trim()),
                        }),
                      ...(operation === 'resume-export' &&
                        args['refresh-review'] !== undefined && {
                          refreshReview: args['refresh-review'],
                        }),
                      ...(operation === 'cv-prepare' &&
                      args.operation !== undefined
                        ? { operation: args.operation }
                        : {}),
                      formats:
                        args.formats === undefined
                          ? undefined
                          : String(args.formats)
                              .split(',')
                              .map((format) => format.trim()),
                    };
          const vacancyCacheDir = await vacancyArchiveConfiguration(
            args,
            applicationConfiguration
          );
          const storeDir = args.store ?? defaultStoreDir();
          const store = await openStore(storeDir);
          const service = createVacancyService({
            store,
            storeDir,
            ...options,
            vacancyCacheDir: vacancyCacheDir ?? options.vacancyCacheDir,
          });
          try {
            if (
              (operation === 'cv-prepare' && input.observeSave) ||
              operation === 'cv-workplace-queue-prepare'
            ) {
              const result = await foregroundCvPreparation(
                service,
                input,
                log,
                operation
              );
              log(encodeWire(result));
              return vacancyCommandExit(operation, result);
            }
            const result = ['cv-publish', 'cv-publish-plan'].includes(operation)
              ? await foregroundCvPublication(service, operation, input)
              : operation === 'discovery-start'
                ? await foregroundVacancyDiscovery(service, input, (receipt) =>
                    log(encodeWire(receipt))
                  )
                : operation === 'resume-export'
                  ? await foregroundResumeExport(service, input, args.out)
                  : operation === 'cv-watch'
                    ? await foregroundCvWatch(service, input, log)
                    : operation === 'login-open'
                      ? await foregroundJobLogin(
                          service,
                          input,
                          log,
                          readLoginInput
                        )
                      : await service[operation](input);
            log(encodeWire(result));
            return vacancyCommandExit(operation, result);
          } finally {
            try {
              await service.stop();
            } finally {
              await store.close?.();
            }
          }
        },
      ])
    )
  );
