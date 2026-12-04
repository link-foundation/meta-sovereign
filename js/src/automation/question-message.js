import { isWhatsappInteractionReply } from '../sources/whatsapp-message-fields.js';

/** Business-authored menu labels cannot serve as conversation evidence. */
export const questionTurnBoundary = (message) =>
  message.service ||
  (message.source === 'whatsapp' && isWhatsappInteractionReply(message));
