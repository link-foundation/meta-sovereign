import { vacancyArchivePath } from '../assignments/vacancy-archive-path.js';

const configurationArgv = (args) => {
  const argv = ['node', 'meta-sovereign'];
  if (args.configuration !== undefined) {
    if (typeof args.configuration !== 'string' || !args.configuration) {
      throw new Error('--configuration requires a file path.');
    }
    argv.push('--configuration', args.configuration);
  }
  return argv;
};

/** Resolve a start policy without mutating the host environment. */
const applicationBooleanConfiguration = async (
  args,
  name,
  environment,
  { env = process.env, cwd = process.cwd() } = {},
  fallback
) => {
  const positive = args[name];
  const negative = args[`no-${name}`];
  if (positive !== undefined && negative !== undefined) {
    throw new Error(`Use one --${name} option.`);
  }
  const explicit = positive ?? negative;
  if (
    explicit !== undefined &&
    ![true, false, 'true', 'false'].includes(explicit)
  ) {
    throw new Error(
      `--${negative === undefined ? name : `no-${name}`} must be true or false.`
    );
  }
  const argv = configurationArgv(args);
  if (explicit !== undefined) {
    const enabled = explicit === true || explicit === 'true';
    argv.push(`--${name}=${negative === undefined ? enabled : !enabled}`);
  }
  const { makeConfig } = await import('lino-arguments');
  const config = makeConfig({
    argv,
    cwd,
    env: { values: env },
    yargs: ({ yargs }) =>
      yargs.option(name, {
        type: 'boolean',
        env: environment,
      }),
  });
  return (
    config[name.replace(/-([a-z])/gu, (_, letter) => letter.toUpperCase())] ??
    fallback
  );
};

export const applicationSurveyConfiguration = (args, configuration) =>
  applicationBooleanConfiguration(
    args,
    'auto-answer-viewed-vacancy',
    'AUTO_ANSWER_VIEWED_VACANCY',
    configuration,
    true
  );

export const applicationRouteConfiguration = (args, configuration) =>
  applicationBooleanConfiguration(
    args,
    'apply-from-vacancy-page',
    'APPLY_FROM_VACANCY_PAGE',
    configuration,
    true
  );

export const vacancyCollectionConfiguration = (args, configuration) =>
  applicationBooleanConfiguration(
    args,
    'collect-vacancies',
    'COLLECT_VACANCIES',
    configuration
  );

export const applicationComparisonConfiguration = (args, configuration) =>
  applicationBooleanConfiguration(
    args,
    'compare-resume',
    'COMPARE_RESUME',
    configuration
  );

export const applicationInsightConfiguration = (args, configuration) =>
  applicationBooleanConfiguration(
    args,
    'vacancy-insights',
    'VACANCY_INSIGHTS',
    configuration
  );

export const applicationAliasConfiguration = (args, configuration) =>
  applicationBooleanConfiguration(
    args,
    'update-resume-aliases',
    'UPDATE_RESUME_ALIASES',
    configuration
  );

export const applicationPreviewConfiguration = async (
  args,
  { env = process.env, cwd = process.cwd() } = {}
) => {
  const argv = configurationArgv(args);
  if (args['vacancy-preview-seconds'] !== undefined) {
    argv.push(`--vacancy-preview-seconds=${args['vacancy-preview-seconds']}`);
  }
  const { makeConfig } = await import('lino-arguments');
  const config = makeConfig({
    argv,
    cwd,
    env: { values: env },
    yargs: ({ yargs }) =>
      yargs.option('vacancy-preview-seconds', {
        type: 'number',
        env: 'VACANCY_PREVIEW_SECONDS',
        default: 3,
      }),
  });
  return config.vacancyPreviewSeconds;
};

export const vacancyArchiveConfiguration = async (
  args,
  { env = process.env, cwd = process.cwd() } = {}
) => {
  const argv = configurationArgv(args);
  const explicit = args['vacancy-cache-dir'];
  if (explicit !== undefined) {
    argv.push(`--vacancy-cache-dir=${vacancyArchivePath(explicit, cwd)}`);
  }
  const { makeConfig } = await import('lino-arguments');
  const config = makeConfig({
    argv,
    cwd,
    env: { values: env },
    yargs: ({ yargs }) =>
      yargs.option('vacancy-cache-dir', {
        type: 'string',
        env: 'VACANCY_CACHE_DIR',
      }),
  });
  return vacancyArchivePath(config.vacancyCacheDir, cwd);
};
