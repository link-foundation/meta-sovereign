import { messageLinkProperties } from '../message-link-targets.js';
import { textReviewTargets } from '../message-links.js';

/** A saved text rule cannot approve a destination hidden behind its label. */
export const questionLinkReview = (question, links) => {
  const properties = messageLinkProperties(links);
  const visible = textReviewTargets(question);
  return {
    ...properties,
    ...(properties.links?.some((target) => !visible.includes(target))
      ? { requiresReview: true, linkReview: true }
      : {}),
  };
};
