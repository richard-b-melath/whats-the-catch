# Terms Analyzer

Understand before you agree.

Terms Analyzer is being rebuilt as an app that runs in the browser and helps
people understand online agreements. Paste an agreement and it lists terms to look
at, with quotes and severity ratings. The text is checked in the browser and isn't
sent or saved. PDF files and AI explanations aren't supported yet.

The original Flask prototype is at the `legacy-flask` git tag.

It provides information, not legal advice.

## Setup

Requires Node.js 22.18 or later.

```
npm install
```

This also turns on a pre-commit hook that blocks commits containing secrets.

| Command                | Purpose                                                     |
| ---------------------- | ----------------------------------------------------------- |
| `npm run dev`          | Start the app locally                                       |
| `npm run check`        | Types, lint, formatting, unit tests and build               |
| `npm run test:e2e`     | Browser tests (first run `npx playwright install chromium`) |
| `npm run scan:secrets` | Scan the current files for secrets                          |
| `npm run test:secrets` | Check that the hook blocks fake secrets                     |

## Structure

- `src/core/`: data contracts, the clause splitter, detection rules and evidence
  checks. Lint rules
  keep UI code, storage and network access out.
- `src/ingest/`: checks and limits for pasted text.
- `src/features/`: the input form, the background analysis and the report.
- `src/app/`: page shell and theme.
- `src/styles/`: colours and base styles.
- `tests/e2e/`: browser tests against the production build.

- `evaluation/`: agreements used to develop and test the rules. Full texts are
  copyrighted, so they stay out of git. `node evaluation/collect.mjs` downloads
  them, and `manifest.json` records what was used.

How findings are rated: [severity methodology](docs/severity-methodology.md)

How well the rules do so far: [evaluation](docs/evaluation.md)

Security incident: [exposed Google API key](docs/security/2026-12-api-key-exposure.md)
