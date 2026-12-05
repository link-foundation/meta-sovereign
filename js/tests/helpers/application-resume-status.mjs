import assert from 'node:assert/strict';

const responsePath = (response) => new URL(response.url()).pathname;

/** Observe an automatic status read after the native choice and its validation. */
export const verifyApplicationResumeStatus = async (
  page,
  choice,
  proof,
  shot
) => {
  const [selected] = await Promise.all([
    page.waitForResponse(
      (response) =>
        responsePath(response) === '/api/vacancies/application-resume' &&
        response.request().method() === 'POST' &&
        response.ok()
    ),
    choice.click(),
  ]);
  await selected.finished();
  const status = await page.waitForResponse(
    (response) =>
      responsePath(response) === '/api/vacancies/application-status' &&
      response.ok()
  );
  await status.finished();
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        globalThis.requestAnimationFrame(() =>
          globalThis.requestAnimationFrame(resolve)
        )
      )
  );
  await shot('proof-after-status');
  assert.equal(await proof.isVisible(), true);
};
