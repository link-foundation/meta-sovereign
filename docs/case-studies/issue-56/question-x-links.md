# X URL entities in shared question review

X supplies expanded destinations separately from message text. DMs from the owner's archive carry `urls[].expanded`. The API returns `entities.urls`, including `expanded_url` and, on posts, `unwound_url`. The X adapter previously substituted a known short URL inside archive text, then dropped the structured destinations. Its API pulls did not request the entities. A saved answer could therefore be selected automatically when a destination was supplied outside the exact question text. [Pinned X DM request fields](https://github.com/xdevplatform/xdk-typescript/blob/1feabf569e3be7c83cf825dacb11e6733de2f47a/src/direct_messages/client.ts#L42-L51) · [Pinned X DM URL schema](https://github.com/xdevplatform/xdk-typescript/blob/1feabf569e3be7c83cf825dacb11e6733de2f47a/src/schemas.ts#L4816-L4859)

The shared source now retains bounded, literal HTTP(S) destinations from archive DMs, live DMs, public posts and archived posts. Existing archive text expansion still shows the expanded URL when the short URL appears in the transcript. The review shows supplied destinations as text and binds confirmation to the exact destinations. Destination-only changes or removal invalidate a pending approval. Malformed metadata holds the question and private access URLs cannot teach reusable answers. Old DM imports with compact raw records require reimport to recover a hidden destination that was originally dropped.

## Reproduction and verification

```sh
python3 -B experiments/issue-56/question-api-links-parent.py --x
node --test --test-concurrency=1 js/tests/question-x-links.test.js
RUN_BROWSER_E2E=1 QUESTION_SCREENSHOT_DIR=docs/screenshots/issue-56-question-x-links python3 -B experiments/issue-56/question-api-links-parent.py --x --browser
RUN_BROWSER_E2E=1 QUESTION_SCREENSHOT_DIR=docs/screenshots/issue-56-question-x-links node experiments/issue-56/question-x-links-browser.mjs
```

All four focused regressions fail on parent `f53a3303`. Node and Deno passed 43 checks each for the X regressions, archive import, X authentication and linked-question suites. The regression exercises the shared CLI and text and binary Lino response, as well as archived and live inputs. The provider browser group runs the X preview scenario in CI.

Chromium reproduces the omitted destination and automatic preview on the parent. Chromium, WebKit and independent Playwright MCP show the exact destination and required review at phone width on the corrected source. The fixture records zero sends and zero live provider calls. MCP records a missing fixture favicon and zero page exceptions. [Evidence archive](data/question-x-links.tar.gz) · [File hashes](data/question-x-links.tar.sha256.json)

![Earlier X question preview omits the expanded destination](../../screenshots/issue-56-question-x-links/before-phone.png)

![Corrected X question preview shows the expanded destination and requires review](../../screenshots/issue-56-question-x-links/after-phone.png)

QA04 remains open for the full authenticated provider and context coverage.
