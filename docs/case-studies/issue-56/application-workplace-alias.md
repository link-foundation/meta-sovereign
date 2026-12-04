# Review an About draft backed by workplace technology evidence

The [pinned HeadHunter audit](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/src/cv-technologies.mjs#L145-L251) gathers canonical technologies from workplace descriptions and skills, then includes them in the categorized About draft. The local application review already found a vacancy spelling such as `Postgres` from an immutable résumé export that used `PostgreSQL` in a job description. Its draft builder required a matching word in About, so the owner saw the suggested spelling but could not review an edit.

For the same exact exported résumé and vacancy, the review can now put `PostgreSQL (Postgres)` in the localized Technologies group. It adds names in alphabetical order and preserves existing categories, names and prose. The existing inline path still serves an ordinary About mention. If the About field was unobserved, its technical headings were ambiguous, or the reviewed facts changed, no draft can drive a native edit. This still requires choosing the editor and explicitly saving on HeadHunter. A fresh export verifies the actual saved text, including edits made by the owner after preparation.

## Reproduce the missing draft

```sh
python3 -B experiments/issue-56/workplace-alias-parent.py
python3 -B experiments/issue-56/workplace-alias-parent.py /tmp/workplace-alias-before
node experiments/issue-56/application-alias-review-browser.mjs /tmp/workplace-alias-after --workplace-alias
```

The exact published parent returns no draft in two focused tests. The browser fixture shows a suggested spelling followed by “No About text can be updated with these spellings.” Node, Bun and Deno each pass 35 focused checks with the correction. The cases include an English biography, localized Russian categories and unrelated personal text, an unclassified section, and the difference between confirmed empty and unobserved About fields.

In Chromium and WebKit the normal vacancy review starts a separate synthetic HeadHunter editor, leaves the application form untouched and records one explicit owner Save and one verified readback. The owner’s actual text remains in the saved receipt after the app reloads. Independent Playwright MCP checks the same before/after text and layout at 390 px, closes the owned application browser and records zero provider clicks, editor attachments, saves, external browser requests or page errors. Authenticated HeadHunter and the rest of the application-driven alias workflow remain open under HH19 and HH20.

| Earlier vacancy review                                                                                                         | Reviewed About insertion                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| ![A suggested spelling with no available About draft](../../screenshots/issue-56-workplace-alias/application-about-before.png) | ![The proposed technology follows the existing biography](../../screenshots/issue-56-workplace-alias/application-about-review.png) |

[Phone-width review](../../screenshots/issue-56-workplace-alias/phone.png) and [the verified Save receipt after reload](../../screenshots/issue-56-workplace-alias/application-about-saved.png) show the application UI in the isolated fixture. The [run and source archive](data/application-workplace-alias.tar.gz) and [manifest](data/application-workplace-alias.tar.sha256.json) preserve the regression and verification.
