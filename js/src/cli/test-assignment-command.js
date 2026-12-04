import { createAssignmentPublisher } from '../assignments/service.js';
import { createAssignmentGithub } from '../assignments/github.js';
import {
  assignmentSourceUrl,
  assignmentTarget,
} from '../assignments/validation.js';
import { assignmentLanguageOverride } from '../assignments/templates.js';
import { rememberFormAssignment } from '../forms/assignment-store.js';
import { createFormReader } from '../forms/reader.js';
import { decodeWire } from '../transport/lino.js';
import { defaultStoreDir } from '../storage/app-directory.js';
import { loadFormInspection } from './forms-inspection-file.js';
import { withAnswerModel } from './answer-model-commands.js';
import {
  assignmentSourceArguments,
  readAssignmentTranscriptions,
  readAssignmentCommandText,
} from './assignment-command-source.js';
import {
  activeAssignmentCommand,
  activeAssignmentSourceCommand,
  usesActiveAssignmentServer,
} from './assignment-active-command.js';

export { TEST_ASSIGNMENT_HELP } from './help.js';

const booleanFlag = (args, key) => {
  if (
    args[key] !== undefined &&
    ![true, false, 'true', 'false'].includes(args[key])
  ) {
    throw new Error(`--${key} must be true or false`);
  }
  return [true, 'true'].includes(args[key]);
};
const sourceLinks = (args) =>
  args['source-links'] === undefined
    ? undefined
    : decodeWire(args['source-links']);

const assignmentOptions = (args, languageOverride, sourceTranscriptions) => ({
  visibility: args.visibility ?? 'private',
  vacancyUrl: args.vacancy,
  sourceUrl: args.source,
  sourceLinks: sourceLinks(args),
  sourceTranscriptions,
  languageOverride,
  vacancy: args['vacancy-snapshot']
    ? decodeWire(args['vacancy-snapshot'])
    : undefined,
  refreshVacancy: booleanFlag(args, 'refresh-vacancy'),
  employers: args.employer ? [args.employer] : [],
});
const resolveTarget = async (name, args, github) =>
  assignmentTarget(
    name?.includes('/')
      ? name
      : `${args.owner ?? (await github.owner())}/${name}`
  );
const inspect = async (args, { file, url }, reader) => {
  if (file && url) {
    throw new Error('Choose --file or --url.');
  }
  return file
    ? loadFormInspection(file)
    : reader.read({
        url,
        browserSlot: args['browser-slot'] ?? 'assignment',
        headless:
          args.headless === undefined
            ? undefined
            : booleanFlag(args, 'headless'),
      });
};

const commandAssignment = async ({
  args,
  source,
  reader,
  store,
  signal,
  stdin,
}) => {
  if (source.standalone) {
    return {
      standalone: true,
      ...(source.from !== undefined
        ? {
            sourceText: await readAssignmentCommandText(
              source.from,
              stdin,
              signal
            ),
          }
        : {}),
    };
  }
  const inspection = await inspect(args, source, reader);
  const assignment = await rememberFormAssignment(store, inspection);
  return { inspection, revision: args.revision ?? assignment?.revision };
};

const commandDraft = async ({
  args,
  source,
  reader,
  store,
  signal,
  stdin,
  github,
  publisher,
  languageOverride,
  sourceTranscriptions,
  name,
}) => {
  const assignment = await commandAssignment({
    args,
    source,
    reader,
    store,
    signal,
    stdin,
  });
  const target = await resolveTarget(name, args, github);
  return (
    await publisher.draft({
      ...assignment,
      target,
      ...assignmentOptions(args, languageOverride, sourceTranscriptions),
    })
  ).draft;
};

const checkRecoveryOptions = (args, dryRun, languageOverride) => {
  if (dryRun) {
    throw new Error('Choose --draft-id to recover or --dry-run to draft.');
  }
  if (languageOverride !== undefined) {
    throw new Error('The saved assignment draft already fixes its language.');
  }
  if (
    args.vacancy !== undefined ||
    args['vacancy-snapshot'] !== undefined ||
    args['refresh-vacancy'] !== undefined
  ) {
    throw new Error(
      'The saved assignment draft already fixes its vacancy context.'
    );
  }
  if (
    args.from !== undefined ||
    args.source !== undefined ||
    args['source-transcriptions'] !== undefined ||
    args['source-links'] !== undefined ||
    args['inspect-source'] !== undefined
  ) {
    throw new Error(
      'The saved assignment draft already fixes its instruction source.'
    );
  }
};

const inspectSource = async (args, openStore, options) => {
  if (
    args._?.length ||
    args['draft-id'] !== undefined ||
    args.from !== undefined ||
    args.file !== undefined ||
    args.url !== undefined ||
    args['source-transcriptions'] !== undefined ||
    args.source !== undefined
  ) {
    throw new Error(
      'Use --inspect-source separately from an assignment draft.'
    );
  }
  const input = {
    sourceUrl: assignmentSourceUrl(args['inspect-source']),
    sourceLinks: sourceLinks(args),
    recognize: args.recognize,
    recognitionLanguage: args['recognition-language'],
  };
  if (args.server !== undefined) {
    return activeAssignmentSourceCommand(args, input);
  }
  const store = await openStore(args.store ?? defaultStoreDir());
  const publisher = createAssignmentPublisher({
    store,
    readSource: options.readAssignmentSource,
    recognizeImage: options.recognizeAssignmentImage,
  });
  const stop = () => publisher.stop().catch(() => {});
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  try {
    return await publisher.inspectSource(input);
  } finally {
    process.removeListener('SIGINT', stop);
    process.removeListener('SIGTERM', stop);
    await publisher.stop();
    await store.close?.();
  }
};

export const testAssignmentCommand =
  ({ openStore, assignmentStdin, ...options }) =>
  async (args, log) => {
    if (args['inspect-source'] !== undefined) {
      log(JSON.stringify(await inspectSource(args, openStore, options)));
      return 0;
    }
    if (
      args.recognize !== undefined ||
      args['recognition-language'] !== undefined
    ) {
      throw new Error(
        'Use --recognize and --recognition-language only with --inspect-source.'
      );
    }
    const dryRun = booleanFlag(args, 'dry-run');
    const languageOverride = assignmentLanguageOverride(args.language);
    const source = assignmentSourceArguments(args);
    const name = args._?.[0];
    if (args['draft-id']) {
      checkRecoveryOptions(args, dryRun, languageOverride);
    } else {
      assignmentTarget(name?.includes('/') ? name : `owner/${name ?? ''}`);
    }
    const sourceTranscriptions = await readAssignmentTranscriptions(
      args['source-transcriptions']
    );
    if (usesActiveAssignmentServer(args, source)) {
      return activeAssignmentCommand({
        args,
        source,
        dryRun,
        context: () =>
          assignmentOptions(args, languageOverride, sourceTranscriptions),
        target: () =>
          resolveTarget(
            name,
            args,
            options.assignmentGithub ?? createAssignmentGithub()
          ),
        log,
      });
    }
    const store = await openStore(args.store ?? defaultStoreDir());
    try {
      return await withAnswerModel(options.modelRunner, async (modelRunner) => {
        const github = options.assignmentGithub ?? createAssignmentGithub();
        const reader = createFormReader({ store, ...options });
        const publisher = createAssignmentPublisher({
          store,
          modelRunner,
          github,
          readVacancy: options.readAssignmentVacancy,
          readSource: options.readAssignmentSource,
        });
        const inputAbort = new AbortController();
        const stop = () => {
          inputAbort.abort();
          publisher.stop().catch(() => {});
          reader.stop().catch(() => {});
        };
        process.once('SIGINT', stop);
        process.once('SIGTERM', stop);
        try {
          if (args['draft-id']) {
            const publication = await publisher.publish({
              draftId: args['draft-id'],
            });
            log(JSON.stringify(publication));
            return publication.ok ? 0 : 1;
          }
          const draft = await commandDraft({
            args,
            source,
            reader,
            store,
            signal: inputAbort.signal,
            stdin: assignmentStdin,
            github,
            publisher,
            languageOverride,
            sourceTranscriptions,
            name,
          });
          if (dryRun) {
            log(JSON.stringify({ ok: true, state: 'draft', draft }));
            return 0;
          }
          const publication = await publisher.publish({ draftId: draft.id });
          log(JSON.stringify({ draft, publication }));
          return publication.ok ? 0 : 1;
        } finally {
          process.removeListener('SIGINT', stop);
          process.removeListener('SIGTERM', stop);
          await Promise.allSettled([publisher.stop(), reader.stop()]);
        }
      });
    } finally {
      await store.close?.();
    }
  };
