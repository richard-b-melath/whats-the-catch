# Terms Analyzer

Understand before you agree.

Terms Analyzer is being rebuilt as an app that runs in the browser and helps
people understand online agreements. **It can't analyze agreements yet.** This
version has the page shell, theme and data contracts only.

The original Flask prototype is at the `legacy-flask` git tag.

It will provide information, not legal advice.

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

- `src/core/`: data contracts and, later, the analysis engine. Lint rules keep
  UI code, storage and network access out.
- `src/app/`: page shell and theme.
- `src/styles/`: colours and base styles.
- `tests/e2e/`: browser tests against the production build.

Security incident: [exposed Google API key](docs/security/2026-12-api-key-exposure.md)
