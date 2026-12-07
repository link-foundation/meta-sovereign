import { appendFileSync, readFileSync } from 'node:fs';

const linux = 'ubuntu-26.04';
const mac = 'macos-26';
const macIntel = 'macos-26-intel';
const windows = 'windows-2025';

const shards = (count, job) =>
  Array.from({ length: count }, (_, index) => job(index + 1));

const runtimeShards = (os, runtime, count, runner = os) =>
  shards(count, (index) => ({
    os,
    runner,
    runtime,
    shard: `${index}/${count}`,
  }));

const linuxTests = [
  { os: linux, runtime: 'node' },
  { os: linux, runtime: 'bun' },
  ...runtimeShards(linux, 'deno', 3),
];

const desktopTests = [
  { os: mac, runtime: 'bun' },
  { os: windows, runtime: 'bun' },
  ...runtimeShards(mac, 'node', 8, macIntel),
  // Two Intel halves replace macOS Deno shard 2/8, which hit the deadline.
  ...runtimeShards(mac, 'deno', 8).filter(({ shard }) => shard !== '2/8'),
  ...['3/16', '4/16'].map((shard) => ({
    os: mac,
    runner: macIntel,
    runtime: 'deno',
    shard,
  })),
  ...['node', 'deno'].flatMap((runtime) => runtimeShards(windows, runtime, 3)),
];

const desktopBuilds = [
  { name: 'linux-x64', runner: linux, os: 'linux', args: '--linux --x64' },
  {
    name: 'linux-arm64',
    runner: `${linux}-arm`,
    os: 'linux',
    args: '--linux --arm64',
  },
  { name: 'macos', runner: mac, os: 'macos', args: '--mac --x64 --arm64' },
  {
    name: 'windows-x64',
    runner: windows,
    os: 'windows',
    args: '--win --x64',
  },
  {
    name: 'windows-arm64',
    runner: 'windows-11-vs2026-arm',
    os: 'windows',
    args: '--win --arm64',
  },
];

export const fastPlatformChecks = ({ event, pullRequest, fullMatrix }) =>
  event === 'pull_request' && pullRequest === 57 && fullMatrix !== '1';

export const checkMatrices = (fast) => ({
  'runtime-matrix': {
    include: fast ? linuxTests : [...linuxTests, ...desktopTests],
  },
  'browser-matrix': {
    include: ['chromium', 'webkit'].flatMap((browser) =>
      shards(10, (shard) => ({
        browser,
        shard,
        runner: !fast && browser === 'webkit' ? macIntel : linux,
      }))
    ),
  },
  'native-matrix': { os: fast ? [linux] : [linux, mac] },
});

export const desktopMatrices = (fast) => ({
  'desktop-matrix': {
    include: fast
      ? desktopBuilds.filter(({ os }) => os === 'linux')
      : desktopBuilds,
  },
  'mobile-matrix': {
    include: [
      { platform: 'android', runner: linux },
      ...(fast ? [] : [{ platform: 'ios', runner: 'xcode-27' }]),
    ],
  },
});

const planners = { checks: checkMatrices, desktop: desktopMatrices };

function main(scope, env) {
  const event = env.GITHUB_EVENT_NAME;
  const pullRequest =
    event === 'pull_request'
      ? JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8')).number
      : undefined;
  const fast = fastPlatformChecks({
    event,
    pullRequest,
    fullMatrix: env.CI_FULL_PLATFORM_MATRIX,
  });
  if (fast) {
    console.log(
      'PR #57 platform pause: running Chromium and WebKit on Linux, plus Android.'
    );
  }
  for (const [name, matrix] of Object.entries(planners[scope](fast))) {
    appendFileSync(env.GITHUB_OUTPUT, `${name}=${JSON.stringify(matrix)}\n`);
  }
}

if (Object.hasOwn(planners, process.argv[2])) {
  main(process.argv[2], process.env);
}
