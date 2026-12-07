import { createVacancySearchReader } from '../../js/src/jobs/read-search.js';
import { hhSearchUrl } from '../../js/src/jobs/options.js';
import { createMemoryStore } from '../../js/src/storage/universal.js';

export const searchBackoffClock = () => {
  let time = 0;
  return {
    now: () => time,
    advance: (ms) => (time += ms),
  };
};

export const vacancyBackoffTiming = () => {
  const clock = searchBackoffClock();
  return {
    now: clock.now,
    wait: async (ms) => clock.advance(ms),
  };
};

export const searchBackoffFixture = ({
  documents = 3,
  observe,
  waited,
} = {}) => {
  const url = hhSearchUrl({ query: 'Python', resume: 'selected' });
  const clock = searchBackoffClock();
  const reloadAt = [];
  let opened = 0;
  let closeCount = 0;
  let document = 1;
  let navigation;
  const page = {
    url: () => url,
    on: () => {},
    off: () => {},
    waitForNavigation: () => {
      navigation = Promise.withResolvers();
      return navigation.promise;
    },
  };
  const read = createVacancySearchReader({
    store: createMemoryStore(),
    searchTiming: {
      now: clock.now,
      wait: async (ms) => {
        const time = clock.advance(ms);
        return waited?.(time);
      },
    },
    openSession: async () => {
      opened++;
      return {
        page,
        close: async () => closeCount++,
        commander: {
          goto: async () => ({
            navigated: true,
            verified: true,
            status: 'ready',
          }),
          evaluate: async ({ args }) => {
            const value = {
              url,
              challenge: false,
              cards: [],
              empty: document >= documents,
              next: null,
              ...(document < documents ? { blankDocument: document } : {}),
            };
            const result = observe?.(document, clock.now(), value) ?? value;
            if (
              args[0]?.url === result.url &&
              args[0].document === result.blankDocument
            ) {
              reloadAt.push(clock.now());
              document++;
              navigation.resolve({ url: () => url, status: () => 200 });
              return { ...result, reloaded: true };
            }
            return result;
          },
        },
      };
    },
  });
  return {
    url,
    reloadAt,
    now: clock.now,
    lifecycle: () => ({ opened, closed: closeCount }),
    read: (options) => read(url, options),
  };
};
