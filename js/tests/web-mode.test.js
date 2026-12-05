/**
 * Browser-only mode (issue #37): the SPA runs without a server, tells
 * the user what is restricted, how to start a local server (npm or
 * GitHub npx) and, in a plain browser, where to get the desktop app.
 */

import { describe, it, expect } from 'test-anywhere';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  DOWNLOAD_PAGE_URL,
  isSafari,
  runtimeOf,
  webModeNotice,
} from '../src/web/web-mode.js';
import { WebModeBanner } from '../src/web/web-mode-banner.js';
import { LocaleContext } from '../src/web/i18n.js';
import { dictionaries } from '../src/web/locales/index.js';

const UA = {
  safariMac:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
  safariIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  chrome:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36',
  chromeIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/141.0 Mobile/15E148 Safari/604.1',
  firefox:
    'Mozilla/5.0 (X11; Linux x86_64; rv:143.0) Gecko/20100101 Firefox/143.0',
};

const PAGES = { hostname: 'link-foundation.github.io', protocol: 'https:' };
const LOCAL = { hostname: '127.0.0.1', protocol: 'http:' };

const render = (props, locale = 'en') => {
  const t = (key, vars = {}) =>
    (dictionaries[locale][key] ?? dictionaries.en[key] ?? key).replace(
      /\{(\w+)\}/g,
      (all, name) => vars[name] ?? all
    );
  return renderToStaticMarkup(
    React.createElement(
      LocaleContext.Provider,
      { value: { locale, t, setLocale: () => {}, available: [] } },
      React.createElement(WebModeBanner, props)
    )
  );
};

describe('runtimeOf', () => {
  it('tells Electron, Capacitor and plain browsers apart', () => {
    expect(runtimeOf({ shell: { platform: 'electron' } })).toBe('electron');
    expect(runtimeOf({ shell: { platform: 'web' }, capacitor: {} })).toBe(
      'capacitor'
    );
    expect(runtimeOf({ shell: { platform: 'web' } })).toBe('web');
    expect(runtimeOf({ shell: undefined, capacitor: undefined })).toBe('web');
  });
});

describe('isSafari', () => {
  it('matches Safari on macOS and iOS only', () => {
    expect(isSafari(UA.safariMac)).toBe(true);
    expect(isSafari(UA.safariIos)).toBe(true);
    expect(isSafari(UA.chrome)).toBe(false);
    expect(isSafari(UA.chromeIos)).toBe(false);
    expect(isSafari(UA.firefox)).toBe(false);
    expect(isSafari(undefined)).toBe(false);
  });
});

describe('webModeNotice', () => {
  it('stays hidden while discovering and once a server is connected', () => {
    expect(webModeNotice({ online: null, runtime: 'web' })).toBe(null);
    expect(webModeNotice({ online: true, runtime: 'web' })).toBe(null);
  });

  it('offers the npm and the GitHub npx command', () => {
    const notice = webModeNotice({ online: false, runtime: 'web' });
    expect(notice.commands.map((option) => option.command)).toEqual([
      'npx -y meta-sovereign serve',
      'npx -y github:link-foundation/meta-sovereign serve',
    ]);
  });

  it('links the download page next to the SPA on GitHub Pages', () => {
    expect(
      webModeNotice({
        online: false,
        runtime: 'web',
        location: new URL('https://fork.github.io/repository/app/'),
        bundleUrl: 'https://fork.github.io/repository/app.0123.min.js',
      }).downloadHref
    ).toBe('https://fork.github.io/repository/download/');
    expect(
      webModeNotice({
        online: false,
        runtime: 'web',
        location: { hostname: '' },
      }).downloadHref
    ).toBe(DOWNLOAD_PAGE_URL);
  });

  it('hides the download link inside the desktop and mobile apps', () => {
    for (const runtime of ['electron', 'capacitor']) {
      const notice = webModeNotice({
        online: false,
        runtime,
        userAgent: UA.safariIos,
      });
      expect(notice.downloadHref).toBe(null);
      expect(notice.safariHint).toBe(false);
    }
  });

  it('adds the Safari loopback hint only for Safari', () => {
    const hint = (userAgent, location = PAGES) =>
      webModeNotice({ online: false, runtime: 'web', userAgent, location })
        .safariHint;
    expect(hint(UA.safariMac)).toBe(true);
    expect(hint(UA.chrome)).toBe(false);
    // The server's own copy is http: Safari's limit is not in the way.
    expect(hint(UA.safariMac, LOCAL)).toBe(false);
  });

  it('links the server copy in Safari and names a server with it off', () => {
    const notice = (userAgent, nearby) =>
      webModeNotice({
        online: false,
        runtime: 'web',
        userAgent,
        nearby,
        location: PAGES,
      });
    expect(notice(UA.safariMac).localHref).toBe(null);
    expect(notice(UA.chrome).localHref).toBe(null);
    // A server seen by its picture: named and linked, never opened.
    const seen = notice(UA.safariMac, {
      origin: 'http://127.0.0.1:8788',
      localUi: true,
    });
    expect(seen.localHref).toBe('http://127.0.0.1:8788/');
    expect(seen.localFound).toBe('http://127.0.0.1:8788');
    const shown = render({ online: false, notice: seen });
    expect(shown).toContain('A server runs at http://127.0.0.1:8788');
    expect(shown).toContain('href="http://127.0.0.1:8788/"');
    const off = notice(UA.safariMac, {
      origin: 'http://127.0.0.1:8788',
      localUi: false,
    });
    expect(off.localOff).toBe('http://127.0.0.1:8788');
    expect(off.localHref).toBe(null);
    const html = render({ online: false, notice: off });
    expect(html).toContain('http://127.0.0.1:8788');
    expect(html).toContain('--local-ui=true');
    expect(off.trustHref).toBe(null);
  });

  it('links the trust page of a server that answers https (R-Y64)', () => {
    const secure = webModeNotice({
      online: false,
      runtime: 'web',
      userAgent: UA.safariMac,
      nearby: { origin: 'http://127.0.0.1:8788', localUi: true, tls: true },
      location: PAGES,
    });
    expect(secure.trustHref).toBe('https://127.0.0.1:8788/trust');
    expect(secure.localHref).toBe('http://127.0.0.1:8788/');
    const html = render({ online: false, notice: secure });
    expect(html).toContain('class="web-mode-trust"');
    expect(html).toContain('href="https://127.0.0.1:8788/trust"');
    expect(html).toContain('node js/bin/meta-sovereign.js trust');
  });
});

describe('WebModeBanner', () => {
  it('renders nothing while a server is connected', () => {
    expect(render({ online: true })).toBe('');
  });

  it('renders the restricted-mode copy, commands and download link', () => {
    const notice = webModeNotice({
      online: false,
      runtime: 'web',
      userAgent: UA.safariMac,
      location: PAGES,
      bundleUrl:
        'https://link-foundation.github.io/meta-sovereign/app.0123.min.js',
    });
    const html = render({ online: false, notice }, 'ru');
    for (const key of [
      'webMode.title',
      'webMode.retry',
      'webMode.download',
      'webMode.dismiss',
      'guide.localServer.github',
    ]) {
      expect(html).toContain(dictionaries.ru[key]);
    }
    expect(html).toContain('github:link-foundation/meta-sovereign serve');
    expect(html).toContain(`href="${DOWNLOAD_PAGE_URL}"`);
    expect(html).toContain('data-runtime="web"');
  });

  it('drops the download link in Electron', () => {
    const notice = webModeNotice({ online: false, runtime: 'electron' });
    const html = render({ online: false, notice });
    expect(html).toContain(dictionaries.en['webMode.title']);
    expect(html).not.toContain(dictionaries.en['webMode.download']);
    expect(html).not.toContain(dictionaries.en['webMode.safari']);
  });

  it('guides mobile users to a server without showing terminal commands', () => {
    const notice = webModeNotice({ online: false, runtime: 'capacitor' });
    for (const locale of Object.keys(dictionaries)) {
      const html = render({ online: false, notice }, locale);
      expect(html).toContain(dictionaries[locale]['webMode.mobileTitle']);
      expect(html).toContain(dictionaries[locale]['webMode.mobileBody']);
      expect(html).toContain('<form');
      expect(html).not.toContain('npx -y');
      expect(html).not.toContain('127.0.0.1');
    }
  });
});

describe('api.rediscover', () => {
  it('does not reload when a manual discovery finishes after navigation', async () => {
    const { api } = await import('../src/web/dom.js');
    const lifetime = new AbortController();
    const discovery = Promise.withResolvers();
    let reloads = 0;
    const pending = api.rediscover({
      discover: () => discovery.promise,
      reload: () => {
        reloads += 1;
      },
      signal: lifetime.signal,
    });
    lifetime.abort();
    discovery.resolve({ origin: 'http://127.0.0.1:8787' });
    expect(await pending).toBe(false);
    expect(reloads).toBe(0);
    expect(
      await api.rediscover({
        signal: lifetime.signal,
        discover: () => {
          throw new Error('An aborted page must not probe');
        },
      })
    ).toBe(false);
  });

  it('reloads only when a server answers', async () => {
    const { api } = await import('../src/web/dom.js');
    let reloads = 0;
    const reload = () => {
      reloads += 1;
    };
    expect(await api.rediscover({ discover: async () => null, reload })).toBe(
      false
    );
    expect(reloads).toBe(0);
    expect(
      await api.rediscover({
        discover: async () => ({ origin: 'http://127.0.0.1:8787' }),
        reload,
      })
    ).toBe(true);
    expect(reloads).toBe(1);
  });
});
