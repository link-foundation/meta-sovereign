import { startServer } from '../../src/server/index.js';

/** Disposable question fixtures use an isolated port with live services disabled. */
export const startQuestionFixtureServer = (
  {
    store,
    storeDir,
    send,
    runner,
    readVacancy,
    forms,
    enableSync = false,
    allowOrigins,
  },
  localUi = false
) =>
  startServer({
    store,
    storeDir,
    port: 0,
    localUi,
    allowOrigins,
    enableSync,
    enableHandlers: false,
    telegramAccount: false,
    forms,
    automations: { scheduler: false, send, modelRunner: runner, readVacancy },
    log: null,
  });
