import { createArchiveDeviceCopy } from './archive-device-copy.js';
import { workspaceName } from './cloud-workspace.js';
import { activeAccount } from './telegram-account-scope.js';

export const deviceCopy = workspaceName()
  ? null
  : createArchiveDeviceCopy({ account: activeAccount() });
