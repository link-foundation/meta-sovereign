import { LINO_TEXT, encodeWire } from '../transport/lino.js';
import {
  WHATSAPP_CALLBACK,
  WHATSAPP_CLOUD_STATUS,
  isWhatsAppCloudStatus,
} from '../transport/whatsapp-webhook-status.js';
import { cliServerClient, localOrSecureOrigin } from './server-lino-client.js';

const usage = 'Use whatsapp-cloud-status [--url=<server-origin>] [--binary].';

export const whatsappCloudStatusCmd = async (args, log) => {
  if (
    args._?.length ||
    Object.keys(args).some((key) => !['_', 'url', 'binary'].includes(key))
  ) {
    log(usage);
    return 1;
  }
  try {
    const origin = localOrSecureOrigin(args.url);
    if (!origin) {
      log('Use an HTTPS or loopback HTTP server origin.');
      return 1;
    }
    const request = cliServerClient(origin, args.binary === true);
    const { ok, answer } = await request(WHATSAPP_CLOUD_STATUS);
    if (ok && isWhatsAppCloudStatus(answer)) {
      const { state, latest } = answer;
      log(
        encodeWire(
          {
            ok: true,
            state,
            ...(state === 'configured' && { callbackPath: WHATSAPP_CALLBACK }),
            ...(state === 'configured' &&
              latest && {
                latest: { at: latest.at, imported: latest.imported },
              }),
          },
          LINO_TEXT
        )
      );
      return 0;
    }
  } catch {
    // Use the same status when the server does not acknowledge the read.
  }
  log('WhatsApp Cloud callback status is unavailable.');
  return 1;
};
