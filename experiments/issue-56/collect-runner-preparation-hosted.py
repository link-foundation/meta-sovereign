"""Verify packaged desktop and native SSH preparation from preserved job logs."""

import json
from pathlib import Path
import subprocess
import sys

from evidence_bundle import write_entries_archive
from hosted_evidence import read_packaged_desktop_receipt, read_reference_contracts, source_reader


root = Path(__file__).resolve().parents[2]
revision, = sys.argv[1:]
sha = subprocess.check_output(['git', 'rev-parse', revision], cwd=root, text=True).strip()
slug = sha[:8]
entries = {}
source = source_reader(root, sha, entries)


def read(name):
    entries[name] = (root / name).read_bytes()
    return entries[name]


def workflow(key, name):
    result = json.loads(read(f'ci-logs/hosted-verification-{slug}-{key}.json'))
    assert result['headSha'] == sha and result['name'] == name
    return result


def job_log(run, name):
    job, = [job for job in run['jobs'] if job['name'] == name]
    assert job['status'] == 'completed' and job['conclusion'] == 'success', name
    return job['url'], read(f"ci-logs/hosted-job-{job['databaseId']}.log").decode().splitlines()


def matching_lines(lines, values):
    matches = []
    for number, line in enumerate(lines, 1):
        if ' {' not in line:
            continue
        try:
            value = json.loads('{' + line.split(' {', 1)[1])
        except json.JSONDecodeError:
            continue
        if value == values:
            matches.append(number)
    return matches


def receipt(lines, values):
    number, = matching_lines(lines, values)
    return number


desktop = workflow('desktop', 'Desktop release')
assert desktop['status'] == 'completed' and desktop['conclusion'] == 'success'
launcher = source('experiments/issue-56/desktop-packaged-launch.mjs')
source('experiments/issue-56/desktop-packaged-runner.mjs')
source('.github/workflows/desktop-release.yml')
packaged = {}
for job, platform, arch in [('linux-x64', 'linux', 'x64'), ('linux-arm64', 'linux', 'arm64'),
                            ('windows-x64', 'win32', 'x64'), ('windows-arm64', 'win32', 'arm64'),
                            ('macos', 'darwin', 'arm64')]:
    url, lines = job_log(desktop, f'Build ({job})')
    number, result = read_packaged_desktop_receipt(lines, platform, arch, launcher)
    assert result['desktopRunnerReady'] and result['desktopRunnerDrained']
    packaged[job] = dict(url=url, line=number, result=result)

checks = workflow('checks', 'Checks and release')
url, lines = job_log(checks, 'Native helpers and containers (ubuntu-26.04)')
for path in ['.github/workflows/release.yml', 'experiments/issue-56/runner-docker-hosted.sh',
             'experiments/issue-56/runner-dependency-hosted.sh',
             'experiments/issue-56/runner-docker-hosted.mjs',
             'experiments/issue-56/runner-node-local.mjs',
             'experiments/issue-56/runner-node-loopback-ssh.py',
             'experiments/issue-56/runner-deployment-native.mjs',
             'js/src/server/runner-tools/locked-dependencies.json']:
    source(path)

native = {'url': url}
for backend in ['docker', 'screen']:
    docker = backend == 'docker'
    row = receipt(lines, dict(actualSsh=True, actualDocker=docker, serverIsolation=backend,
        actualApplication=True, health='ready', explicitStarts=2, noImplicitLaunch=True,
        privateDataRetained=True, foreignContainerRefused=docker, mutuallyExclusiveModes=True,
        privateLauncherPreparedAndReused=True, liveProvider=False))
    assert lines[row].endswith(' {"applicationResourcesClosed":true}')
    native[backend] = dict(line=row, cleanupLine=row + 1)

native['productionSource'] = receipt(lines, dict(production=True, actualSsh=True,
    requests=2, tamperRefused=True, ownerDirectoryPreserved=True, sourcePrepared=True,
    warmReused=True, productionGraphLoaded=True, resourcesClosed=True))
native['productionDependencies'] = receipt(lines, dict(nativeNpm=True, actualSsh=True,
    actualDocker=False, production=True, installs=1, installedPackages=15,
    coldVerified=True, warmReused=True, resourcesClosed=True))
native['dockerImage'] = receipt(lines, dict(actualDocker=True, actualSsh=True,
    loopbackRegistry=True, digestPinned=True, pulls=1, localImageIdReused=True,
    resourcesClosed=True))
for key in ['missingApplicationRetainsReadyPeer', 'incompleteApplicationRetainsReadyPeer']:
    docker_line, screen_line = matching_lines(lines, {key: True})
    assert docker_line < native['docker']['line'] < screen_line < native['screen']['line']
    native[key] = dict(docker=docker_line, screen=screen_line)
for key in ['cleanupRefusalRetainsReadyPeer', 'preparedImageReused']:
    native[key] = receipt(lines, {key: True})
cold = dict(nodeOnPath=False, npmOnPath=False, nativeScreen=True, checksumRefusal=True,
    privateCache=True, coldAndWarmReady=True, stopConfirmed=True)
native['coldSsh'] = receipt(lines, dict(**cold, actualSsh=True))
native['coldLocal'] = receipt(lines, cold)
native['preinstalledNode'] = receipt(lines, dict(nodeOnPath=True, npmOnPath=False,
    nativeScreen=True, keptPathNode=True, warmWithoutNpmRuntime=True, privateCache=True,
    coldAndWarmReady=True, stopConfirmed=True))

reference = read_reference_contracts(root, {None: ['ci-logs/pinned-vk-desktop-readme.json',
    'ci-logs/pinned-vk-desktop-ssh-installer.json']}, entries,
    '8fbf3b7c42fd8e995ef137cab9b9653a7dc9b1a1')
assert b'dependencies installed automatically on first launch' in entries['references/README.md']
installer = entries['references/src/server/ssh-installer.js']
for tool in [b'screen', b'docker']:
    assert b'install ' + tool + b' first' in installer

for path in [Path(__file__).name, 'hosted_evidence.py', 'evidence_bundle.py']:
    read(f'experiments/issue-56/{path}')
entries['metadata.json'] = (json.dumps(dict(sha=sha, packaged=packaged, native=native,
    reference=reference, fullWorkflowAcceptance=False), indent=2) + '\n').encode()
write_entries_archive(root / f'docs/case-studies/issue-56/data/runner-preparation-hosted-{slug}.tar.gz', entries)
