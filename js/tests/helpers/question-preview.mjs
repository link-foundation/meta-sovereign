import { openNativeDisclosure } from './native-disclosure.mjs';

export { openNativeDisclosure as openQuestionDisclosure };

export const openQuestionPreview = async (page) => {
  const panel = page.locator('[data-question-controls]');
  await openNativeDisclosure(panel);
  const preview = panel.locator('details').filter({
    has: page.locator(':scope > summary', { hasText: /^Preview answer$/u }),
  });
  await openNativeDisclosure(preview);
  return { panel, preview };
};

/** Request a preview through its visible controls; assertions stay with callers. */
export const requestQuestionPreview = async (preview, question) => {
  await preview
    .getByLabel('Question or pattern', { exact: true })
    .fill(question);
  await preview
    .getByRole('button', { name: 'Preview answer', exact: true })
    .click();
};
