# Mixed requirements in a HeadHunter description

Open the application preview for a vacancy whose full description contains `Requirements: PostgreSQL and React Native. Preferred: Docker.` The isolated résumé contains PostgreSQL. At `5f970185`, the preview put both React Native and Docker under preferred technologies, and the aggregate report omitted the required clause.

The shared matcher now classifies the two clauses independently. An explicit heading changes the section for subsequent text. A phrase such as `Docker would be a plus` applies only to its clause. Match offsets still address the original vacancy text, including names with periods such as Node.js. The cached report includes the required clause with its original spelling and punctuation. Old reports recover with their original parser and fingerprint.

```sh
node --test --test-concurrency=1 js/tests/job-technology-analysis.test.js
deno test -A --no-check js/tests/job-technology-analysis.test.js
node experiments/issue-56/application-mixed-requirements-browser.mjs docs/screenshots/issue-56-vacancy-mixed-requirements
```

The focused regression fails on the published parent. In Chromium, the parent matcher gives **Required and absent** as **None** and **Preferred and absent** as **React Native, Docker**. The corrected matcher shows **React Native** and **Docker** in their respective categories. Both screenshots show the same vacancy and résumé, and neither run enters or submits an application. The corrected scenario also runs in the hosted application collection browser group. Playwright MCP independently validates the categories, read-only reload and zero native clicks at 390 pixels. HH03 remains open.
