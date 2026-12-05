// Attachments of imported archive messages (R-Z15): Facebook/Messenger,
// Instagram, X, LinkedIn and WhatsApp exports. The importers copy each
// file to `media/<network>/<sha256>.<ext>` and store `{kind, name, path,
// sha256, size}` on the message; the server shows it at
// /api/media/<network>/<file> (../server/routes-media.js). Pictures are
// drawn inline, audio and video get a player, other files are chips with
// name and size; a file that was not imported (the archive did not hold
// it, or WhatsApp omitted it) is a "media not imported" chip, never a
// broken picture.

import React, { useEffect, useRef, useState } from 'react';
import { useT } from './i18n.js';
import { activeAccount } from './telegram-account-scope.js';
import { workspaceName } from './cloud-workspace.js';
import { createArchiveDeviceCopy } from './archive-device-copy.js';
import { debugBrowser } from './client-log.js';
import { mediaSrc } from './media-src.js';
import { formatSize } from './download/model.js';

import { LoadingImage, LoadingPlayer, MediaLoading } from './media-loading.js';

const el = React.createElement;
const deviceCopy = workspaceName()
  ? null
  : createArchiveDeviceCopy({ account: activeAccount() });

// The address the page loads the file from (the app's server).
const useMediaUrl = (api, path) => {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let live = true;
    if (!path) {
      return undefined;
    }
    const wanted =
      typeof api?.archiveMediaUrl === 'function'
        ? api.archiveMediaUrl(path)
        : Promise.resolve(path);
    wanted.then((got) => live && setUrl(got ?? null)).catch(() => {});
    return () => {
      live = false;
    };
  }, [api, path]);
  return url;
};

const Missing = ({ item }) => {
  const t = useT();
  return el(
    'span',
    {
      className: 'remote-chip is-missing',
      'data-archive-missing': item.kind,
      title: t('chat.archive.notImportedShort'),
    },
    t('chat.archive.notImported', { name: item.name ?? t('chat.remote.file') })
  );
};

const FileChip = ({ item, url }) => {
  const t = useT();
  const label = [item.name ?? t('chat.remote.file'), formatSize(item.size)]
    .filter(Boolean)
    .join(' · ');
  return el(
    'a',
    {
      className: 'remote-chip',
      'data-archive-file': item.kind,
      href: url,
      download: item.name ?? '',
      title: t('chat.archive.save', { name: item.name ?? '' }),
    },
    `📎 ${label}`
  );
};

const PICTURES = new Set(['photo', 'gif', 'sticker']);

const Stored = ({ item, url }) => {
  const [broken, setBroken] = useState(false);
  if (!url) {
    return el(
      'span',
      { className: 'loading-image' },
      el(MediaLoading, { active: true })
    );
  }
  const label = item.name ?? item.kind;
  if (PICTURES.has(item.kind) && !broken) {
    return el(
      'a',
      { href: url, target: '_blank', rel: 'noopener noreferrer', title: label },
      el(LoadingImage, {
        ...mediaSrc(url),
        className: `remote-img remote-${item.kind}`,
        alt: label,
        loading: 'lazy',
        decoding: 'async',
        'data-archive-image': '',
        onError: () => setBroken(true),
      })
    );
  }
  if (item.kind === 'video' && !broken) {
    return el(LoadingPlayer, {
      as: 'video',
      ...mediaSrc(url),
      className: 'remote-img',
      controls: true,
      preload: 'metadata',
      'data-archive-video': '',
      onError: () => setBroken(true),
    });
  }
  if ((item.kind === 'audio' || item.kind === 'voice') && !broken) {
    return el(LoadingPlayer, {
      as: 'audio',
      ...mediaSrc(url),
      controls: true,
      preload: 'none',
      'data-archive-audio': '',
      onError: () => setBroken(true),
    });
  }
  return el(FileChip, { item, url });
};

const useDeviceCopy = (item) => {
  const operation = useRef(null);
  const supported = Boolean(deviceCopy?.supports(item));
  const [copy, setCopy] = useState(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [objectUrl, setObjectUrl] = useState(null);

  useEffect(() => {
    if (!supported) {
      return undefined;
    }
    const controller = new globalThis.AbortController();
    deviceCopy
      .read(item)
      .then((blob) => {
        if (!controller.signal.aborted) {
          setCopy(blob);
          setReady(true);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          debugBrowser('archive-device-copy-read-failed', {
            error: error?.name,
          });
          setFailed(true);
          setReady(true);
        }
      });
    return () => {
      controller.abort();
      operation.current?.abort();
    };
  }, [item.path, item.size, supported]);

  useEffect(() => {
    if (!copy) {
      setObjectUrl(null);
      return undefined;
    }
    const href = globalThis.URL.createObjectURL(copy);
    setObjectUrl({ blob: copy, href });
    return () => globalThis.URL.revokeObjectURL(href);
  }, [copy]);

  return {
    supported,
    ready,
    busy,
    failed,
    kept: Boolean(copy),
    objectUrl: objectUrl?.blob === copy ? objectUrl.href : null,
    async update(url) {
      if (operation.current) {
        return;
      }
      const controller = new globalThis.AbortController();
      operation.current = controller;
      debugBrowser('archive-device-copy-start', { remove: Boolean(copy) });
      setBusy(true);
      setFailed(false);
      try {
        if (copy) {
          await deviceCopy.remove(item);
        } else {
          await deviceCopy.save(item, url, controller.signal);
        }
        const blob = await deviceCopy.read(item);
        if (!controller.signal.aborted) {
          setCopy(blob);
        }
      } catch (error) {
        debugBrowser('archive-device-copy-update-failed', {
          error: error?.name,
          code: error?.code,
          aborted: controller.signal.aborted,
        });
        if (!controller.signal.aborted) {
          setFailed(true);
        }
      } finally {
        if (operation.current === controller) {
          operation.current = null;
        }
        if (!controller.signal.aborted) {
          setBusy(false);
        }
      }
    },
  };
};

const CopyControls = ({ copy, url, name }) => {
  const t = useT();
  const action = t(
    copy.kept ? 'chat.archive.removeDeviceCopy' : 'chat.archive.keepDeviceCopy'
  );
  return el('span', { className: 'row', 'aria-busy': copy.busy }, [
    el(
      'button',
      {
        key: 'toggle',
        type: 'button',
        'data-action': 'archive-device-copy',
        'aria-label': `${action} · ${name}`,
        disabled: copy.busy || !copy.ready || (!url && !copy.kept),
        onClick: () => copy.update(url),
      },
      action
    ),
    copy.failed
      ? el(
          'span',
          { key: 'failed', role: 'alert' },
          t('chat.archive.deviceCopyFailed')
        )
      : copy.objectUrl
        ? el(
            'span',
            { key: 'ready', role: 'status' },
            t('chat.archive.deviceCopyReady')
          )
        : null,
  ]);
};

const Item = ({ item, api }) => {
  const url = useMediaUrl(api, item.path);
  const copy = useDeviceCopy(item);
  if (item.kind === 'link' && item.url) {
    return el(
      'a',
      {
        className: 'remote-chip',
        href: item.url,
        target: '_blank',
        rel: 'noopener noreferrer',
      },
      item.caption || item.url
    );
  }
  if (item.omitted || !item.path) {
    return el(Missing, { item });
  }
  const waitingForCopy =
    copy.supported &&
    !copy.failed &&
    (!copy.ready || (copy.kept && !copy.objectUrl));
  const source = waitingForCopy ? null : (copy.objectUrl ?? url);
  const content = el(Stored, { item, url: source, key: source ?? 'loading' });
  return copy.supported
    ? el('span', { className: 'col', 'data-archive-device-copy': '' }, [
        content,
        el(CopyControls, {
          copy,
          url,
          name: item.name ?? item.kind,
          key: 'copy',
        }),
      ])
    : content;
};

/** All the attachments of one imported message, in order. */
export const ArchiveAttachments = ({ media, api }) =>
  el(
    'div',
    {
      className: 'remote-media archive-media',
      'data-archive-media': String(media.items.length),
    },
    media.items.map((item, index) =>
      el(Item, {
        key: `${index}:${item.path ?? item.kind}:${item.size ?? ''}`,
        item,
        api,
      })
    )
  );
