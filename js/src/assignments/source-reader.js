import { readAssignmentPage } from './read-page.js';
import { readAssignmentSourceDocument } from './source-document.js';
import { readAssignmentAttachment } from './source-attachment.js';
import { assignmentSourceUrl } from './validation.js';
import { assignmentSourceReceipt } from './source.js';
import { assignmentSectionPatterns } from '../forms/assignment-recognition.js';
import { MAX_ASSIGNMENT_INSTRUCTION_LINKS } from './source-links.js';
import { markdownAssignmentLinks } from './source-markdown-links.js';

/** Explicit instruction URLs use a separate profile, never the review browser. */
export const createAssignmentSourceReader =
  ({ store, openSession }) =>
  async (value, { signal, discover = false, preview = false } = {}) => {
    const url = assignmentSourceUrl(value);
    return readAssignmentPage({
      store,
      openSession,
      signal,
      url,
      platform: 'forms',
      slot: 'assignment-source',
      kind: 'source',
      redirects: true,
      read: readAssignmentSourceDocument,
      ...(discover
        ? {
            execute: ({ commander }) =>
              commander.evaluate({
                fn: readAssignmentSourceDocument,
                args: [
                  {
                    instructionPattern: assignmentSectionPatterns.instructions,
                    maxLinks: MAX_ASSIGNMENT_INSTRUCTION_LINKS,
                  },
                ],
              }),
          }
        : {}),
      readResponse: (options) =>
        readAssignmentAttachment({ ...options, preview }),
      validate: async (read) => {
        const capturedAt = new Date().toISOString();
        if (read?.image || read?.pdfPages) {
          return { ...read, requestedUrl: url, capturedAt };
        }
        return (
          await assignmentSourceReceipt(
            {
              ...read,
              ...(discover &&
                read?.markdown &&
                read.complete &&
                typeof read.text === 'string' &&
                markdownAssignmentLinks(
                  read.text,
                  assignmentSourceUrl(read.url)
                )),
              requestedUrl: url,
              capturedAt,
            },
            url
          )
        ).source;
      },
    });
  };
