import { cvWorkplaceBrowserFixture } from './cv-workplace-browser-fixture.mjs';
import {
  cvWatchWorkplaceHtml,
  cvWatchWorkplaceExport,
} from './cv-watch-workplace-fixture.mjs';
import { cvWorkplaceListHtml } from './cv-created-workplace-fixture.mjs';
import { waitFor } from '../../js/tests/helpers/wait-for.js';

/** Test control for the provider click and its actual watcher acknowledgement. */
export const openFixtureWorkplace = (provider) => {
  let baselineReady;
  const expose = provider.exposeBinding.bind(provider);
  provider.exposeBinding = (name, callback) =>
    expose(name, async (source, event) => {
      const ready = await callback(source, event);
      if (event.event === 'workplace-opened') {
        baselineReady = ready === true;
      }
      return ready;
    });
  return async ({ synthetic = false } = {}) => {
    baselineReady = undefined;
    const add = provider.locator('[data-qa="list-add"]');
    if (synthetic) {
      await add.dispatchEvent('click');
    } else {
      await add.click();
    }
    await waitFor(() => baselineReady !== undefined);
    return baselineReady;
  };
};

/** Owned synthetic HH origin. Every write is a manual fixture Save, never a provider request. */
export const cvCreatedWorkplaceBrowserFixture = async (
  browser,
  {
    buttons = false,
    hydrated = false,
    grouped = false,
    contextual = false,
    fullNavigation = false,
  } = {}
) => {
  const f = await cvWorkplaceBrowserFixture(browser);
  const { provider } = f;
  const originalDescription = 'Original description';
  let description = originalDescription;
  let ids = ['123'];
  let mode = 'ready';
  const counters = { lists: 0, records: 0, ownerSaves: 0, exports: 0 };
  const listRoot = 'https://hh.ru/profile/edit/experience';
  const listUrl = contextual
    ? `${listRoot}?resumeFrom=abc123&hhtmFrom=resume`
    : listRoot;
  const url = `${listRoot}?resumeFrom=abc123`;
  const hydratedList = () => {
    const markup = cvWorkplaceListHtml(ids, { buttons: true, grouped });
    return fullNavigation
      ? markup.replace(
          '<button data-qa="list-add">Add new</button>',
          '<a data-qa="list-add" href="?resumeFrom=abc123">Add new</a>'
        )
      : markup;
  };
  const embed = (html) => JSON.stringify(html).replaceAll('<', '\\u003c');
  await provider.context().route('**/profile/edit/experience**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (
      path === '/profile/edit/experience' &&
      !route.request().isNavigationRequest()
    ) {
      counters.lists++;
      return route.fulfill({
        contentType: 'text/html',
        body: `${
          hydrated
            ? '<main aria-busy="true"></main>'
            : cvWorkplaceListHtml(ids, {
                buttons,
              })
        }<script>globalThis.inertNewRecordScriptExecuted=true;</script>`,
      });
    }
    if (fullNavigation && route.request().url() === listUrl) {
      return route.fulfill({ contentType: 'text/html', body: hydratedList() });
    }
    if (fullNavigation && route.request().url() === url) {
      return route.fulfill({
        contentType: 'text/html',
        body: cvWatchWorkplaceHtml({ secondary: true }).replace(
          "location.href='/resume/abc123';",
          `globalThis.location.assign(${JSON.stringify(listUrl)});`
        ),
      });
    }
    if (hydrated && route.request().url() === listUrl) {
      const editor = cvWatchWorkplaceHtml({ secondary: true })
        .split('<body>')[1]
        .split('<script>')[0];
      return route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><html lang="en"><body><script>
        const showList = (markup) => {
          document.body.innerHTML = markup;
          document.querySelector('[data-qa="list-add"]').addEventListener('click', () => {
            history.replaceState(null, '', ${JSON.stringify(url)});
            document.body.innerHTML = ${embed(editor)};
            document.querySelector('[data-qa="profile-layout-save-button"]').addEventListener('click', async () => {
              const response = await fetch('/fixture/workplace', { method: 'POST', body: document.querySelector('textarea').value });
              history.replaceState(null, '', ${JSON.stringify(listUrl)});
              showList(await response.text());
            });
          });
        };
        showList(${embed(hydratedList())});
        </script></body></html>`,
      });
    }
    if (
      path !== '/profile/edit/experience' &&
      !route.request().isNavigationRequest()
    ) {
      counters.records++;
    }
    return route.fulfill({
      contentType: 'text/html',
      body:
        cvWatchWorkplaceHtml({
          description:
            path.endsWith('/987') && mode === 'mismatch'
              ? 'Old record description'
              : path.endsWith('/987')
                ? description
                : originalDescription,
          secondary: true,
        }) +
        (route.request().isNavigationRequest()
          ? ''
          : '<script>globalThis.inertNewRecordScriptExecuted=true;</script>'),
    });
  });
  await provider.context().route('**/fixture/workplace', (route) => {
    counters.ownerSaves++;
    description = route.request().postData();
    ids =
      mode === 'older'
        ? ['123']
        : mode === 'ambiguous'
          ? ['123', '987', '988']
          : ['123', '987'];
    return route.fulfill({
      status: 200,
      body: hydrated ? hydratedList() : 'Saved',
    });
  });
  await provider
    .context()
    .route('**/resume_converter/resume.txt?**', (route) => {
      counters.exports++;
      const original = cvWatchWorkplaceExport(originalDescription, false);
      const otherCv =
        new URL(route.request().url()).searchParams.get('hash') === 'russian';
      let body = original;
      if (otherCv) {
        body = original.replace(
          'Example Labs',
          'Unrelated employer retained in the other CV'
        );
      } else if (ids.includes('987') && mode !== 'stale-export') {
        const workplace = /<div class="resume-experience">.*?<\/div>/su;
        const added = cvWatchWorkplaceExport(description, false).match(
          workplace
        )[0];
        body = original.replace(workplace, (existing) => added + existing);
      }
      return route.fulfill({
        contentType: 'text/html',
        body,
      });
    });
  await provider.goto(hydrated ? listUrl : url);
  // Only inert readback responses contain the execution trap.
  await provider.evaluate(() => {
    delete globalThis.inertNewRecordScriptExecuted;
  });
  return {
    ...f,
    url,
    listUrl,
    createdCounters: counters,
    mode: (value) => {
      mode = value;
    },
    reset: async () => {
      ids = ['123'];
      mode = 'ready';
      description = originalDescription;
      await provider.goto(hydrated ? listUrl : url);
    },
  };
};
