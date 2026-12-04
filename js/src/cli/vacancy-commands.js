import { createApplicationCommands } from './application-command.js';
import { vacancyOperations } from './command-names.js';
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
    (!['prepared', 'saved'].includes(result.preparation?.state) ||
      (result.preparation.refreshExportId &&
        result.exportJob?.reviewRefresh?.state !== 'rebuilt'))) ||
  (operation === 'cv-workplace-queue-prepare' &&
    result.preparation?.ownerSave?.proposalRetained !== true) ||
  (operation === 'cv-translate' && translationIncomplete(result))
    ? 1
    : 0;

export { VACANCY_HELP } from './help.js';

const discoveryCommandSettings = async (operation, args, configuration) => ({
  latestResume:
    operation === 'discovery-start'
      ? typedFlag(args, 'latest-resume', 'boolean')
      : undefined,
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

const readBrowserSettings = (args) => {
  const multipleTabs = typedFlag(args, 'no-single-tab', 'boolean');
  return {
    keepBrowserOpen: typedFlag(args, 'keep-browser-open', 'boolean'),
    browserIdleTimeout: typedFlag(args, 'browser-idle-timeout', 'number'),
    singleTab: multipleTabs === undefined ? undefined : !multipleTabs,
  };
};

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
                      ...([
                        'search',
                        'collect',
                        'discovery-start',
                        'login-open',
                      ].includes(operation) && readBrowserSettings(args)),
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
                      ...(operation === 'cv-prepare' &&
                        args['refresh-export-id'] !== undefined && {
                          refreshExportId: args['refresh-export-id'],
                        }),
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
