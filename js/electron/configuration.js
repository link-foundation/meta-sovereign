import { parseArgs } from '../src/cli/lino-args.js';
import { startupArguments } from '../src/cli/startup-configuration.js';
import { serveOptions } from '../src/cli/server-options.js';
import { vacancyArchiveConfiguration } from '../src/cli/application-configuration.js';

/** The same user/local files and explicit options as serve, with shell defaults. */
export const desktopConfiguration = async (argv, configuration) => {
  const args = await startupArguments(parseArgs(argv), configuration);
  const vacancyCacheDir = await vacancyArchiveConfiguration(
    args,
    configuration
  );
  return {
    port: Number(
      args.port ?? (String(args['local-ui']) === 'false' ? 8787 : 0)
    ),
    rememberLocalUiPort:
      args.port === undefined && String(args['local-ui']) !== 'false',
    localUi: true,
    ...serveOptions({ ...args, vacancyCacheDir }, { defaultTls: false }),
    ...(args.store !== undefined ? { storeDir: args.store } : {}),
  };
};
