# Prepare the detached runner’s production dependencies

A fresh checkout could pass the application file check and fail the module import. Parent `328e5282` also rejected an explicit lock approval in the runner profile. A cold target remained unusable until its owner logged in and installed dependencies.

1. Provision a fresh copy of the application source on the execution host. Review that release's `package-lock.json` and compute its SHA-256.
2. In **Settings → Runner sessions → Edit session targets**, set the target's `directory` to the checkout root, `cli` to its `js/bin/meta-sovereign.js` and `applicationLock` to the reviewed digest. The CLI also accepts `--server-application-lock` and `--local-application-lock`.
3. Select **Start** while the other runner is active. The controller validates the configured lock and runs `npm ci` inside a private stage with lifecycle scripts disabled. The stage verifies the application graph before it creates the checkout's `node_modules` link. After the staged install is published, the controller loads the real graph from the original CLI path and then stops the active peer.
4. Stop and start the destination again. The lock and graph are checked again, and the prepared dependency tree is reused. A changed digest, unacceptable artifact source, incomplete graph or existing owner-managed tree preserves the active session.

![Before, Settings cannot read the profile with a dependency approval](../../screenshots/issue-56-runner-application-lock/before-phone.png)

![The saved lock and installation hint in the profile editor](../../screenshots/issue-56-runner-application-lock/profile-phone.png)

![After, Settings confirms the server runner after dependency preparation](../../screenshots/issue-56-runner-application-lock/mcp-phone.png)

- The [focused regression](../../../js/tests/runner-application-preparation.test.js) invokes native npm using the repository's small vendored dependency. The parent fails the explicit Start case. The current test verifies one cold install, warm reuse, stale approval, unauthorized artifact sources, a damaged source graph and preservation of an owner-managed dependency directory. Docker command checks bind the installation to the resolved image and SSH account.
- [Both Lino encodings and the CLI](../../../js/tests/runner-profile-api.test.js) save and reopen the review digest without starting a session. Chromium and independent Playwright MCP confirm the isolated session following real dependency preparation. In one phone run, an overlapping status request returned HTTP 409 for the initial profile read. **Reload saved profile** recovered it, and the cold and warm starts completed. The browser fixture controls the backend's session observations. [Profile read follow-up](runner-profile-read.md)
- A temporary checkout of the actual application installed the complete production recipe and loaded the worker graph. The [native experiment](../../../experiments/issue-56/runner-application-native.mjs) also runs the cold and warm path with the real OpenSSH client through a private loopback SSH fixture. The [hosted fixture](../../../experiments/issue-56/runner-docker-hosted.sh) adds native Docker installation using the same image selected for the runner and the actual application production recipe over SSH.
- The [evidence archive](data/runner-application-preparation.tar.gz) preserves the focused logs, configuration, parent source and screenshots. The [SHA-256 manifest](data/runner-application-preparation.tar.sha256.json) records each file. [npm ci](https://docs.npmjs.com/cli/v11/commands/npm-ci/) · [npm lockfiles](https://docs.npmjs.com/cli/v11/configuring-npm/package-lock-json/)

VD01 remains open for hosted exact-source evidence, reviewed source deployment and preparation of missing operating-system prerequisites.

## December 4 Docker graph timeout

The hosted Linux fixture for `678efc2e` verified a digest-pinned registry image
over SSH at line 416. The next command was the read-only Docker application
graph check. It hit the transport deadline at line 417 and the first explicit
server Start assertion failed at lines 418–430. That command checks application
imports before launching a service. The build had already taken 17.0 seconds
to establish its working directory at lines 299–300. Runner or Docker daemon
latency is possible. The failed run provides no timings inside the graph
command to identify where the deadline elapsed. [Complete failing job](https://github.com/link-foundation/meta-sovereign/actions/runs/47235375708/job/144713379406)

The local pinned Node base replay loaded the complete graph in 3.227 seconds.
The network-disabled, read-only replay using the production command returned in
4.042 seconds and recorded container creation, start, exit and destruction.
The first local variant hit a nested cgroup error before starting, which applies
to the local resource override used in that replay.

The [fixture trace](../../../experiments/issue-56/runner-docker-graph-trace.mjs)
tags each owned graph check and reads Docker lifecycle events for that tag.
The original production deadline remains in effect. At `8830e970`, hosted
Linux recorded 3.204 seconds for the first successful check, including 2.227
seconds before container creation. The intentionally incomplete graph returned
code 1 in 267 ms, and the next two checks succeeded in 873 ms each.
Lines 418–431 record all four checks and destruction events. The fixture then
confirmed Docker and screen sessions ready over SSH, retained the active peer
on refused or incomplete preparation, and closed its resources. The job
finished successfully at 00:49:49 UTC. The prior timeout did not recur.
[Complete passing job](https://github.com/link-foundation/meta-sovereign/actions/runs/47237589068/job/144722877143)

The [replay archive](data/runner-docker-graph-trace.tar.gz) and [manifest](data/runner-docker-graph-trace.tar.sha256.json)
preserve both raw hosted logs, the original SSH artifact, the bounded local
logs, outcome metadata and the traced sources.
