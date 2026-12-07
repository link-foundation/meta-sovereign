/** Delay one delivered plan in the page while Playwright can read its response. */
export const delayFirstPublicationPlan = (page) =>
  page.addInitScript(() => {
    const fetch = globalThis.fetch.bind(globalThis);
    let delayed = false;
    globalThis.fetch = async (...args) => {
      const response = await fetch(...args);
      if (!delayed && response.url.endsWith('/api/forms/sessions/plan')) {
        delayed = true;
        await new Promise((resolve) => globalThis.setTimeout(resolve, 1200));
      }
      return response;
    };
  });
