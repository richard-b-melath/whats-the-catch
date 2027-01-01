# Terms Analyzer

Understand before you agree.

Terms Analyzer is a Chrome extension. Open a terms or privacy page, click the icon,
and a side panel shows in short what to watch out for: a summary, the dangers with a
severity rating, and the page's exact wording for each one.

- Picture tiles show at a glance which areas matter: your money, data, content, account,
  rights and losses. Details open only when you tap.
- Fixed rules find and rate the dangers. This works without AI.
- AI writes the summary and points out other terms. It uses
  [Ollama](https://ollama.com) on the same computer, so the page isn't sent to the
  internet or saved. AI can be wrong, and it can't change what the rules found.
- You can ask a question about the terms. Every answer shows the wording it is based on.
- It reads terms, privacy policies and cookie policies. One button checks all that a
  sign-up page links to, in one result, without leaving the page. It opens the links in
  background tabs, reads them and closes them.
- The fixed rules don't cover cookies yet. Only AI points out what a cookie policy says.
- It can colour the risky wording on the page, include folded-away sections and copy
  the result as text.
- It explains an open cookie pop-up: what accepting means and which button refuses. It
  reads English and German pop-ups, and never clicks anything. Pop-ups that come from
  another site in a frame can't be read.
- It can read a page only after you click the icon there (or press Alt+Shift+T). For a
  linked page, Chrome asks you to allow that site, and the access is removed afterwards.
- It can't read PDFs or Chrome's own pages, and it works on English and German text. Explanations are in
  English, and quotes stay in the page's language.

The repository also has a web version, where you paste an agreement or choose a PDF.

The original Flask prototype is at the `legacy-flask` git tag.

It provides information, not legal advice.

## Setup

Requires Node.js 22.18 or later.

```
npm install
```

This also turns on a pre-commit hook that blocks commits containing secrets.

| Command                   | Purpose                                                                    |
| ------------------------- | -------------------------------------------------------------------------- |
| `npm run dev`             | Start the web version locally                                              |
| `npm run build:extension` | Build the extension into `dist-extension/`                                 |
| `npm run check`           | Types, lint, formatting, unit tests and builds                             |
| `npm run test:e2e`        | Browser tests (first run `npx playwright install chromium firefox webkit`) |
| `npm run scan:secrets`    | Scan the current files for secrets                                         |
| `npm run test:secrets`    | Check that the hook blocks fake secrets                                    |

## Install the extension

1. Install Ollama and download a model: `ollama pull qwen3:8b`
2. Run `npm run build:extension`
3. Open `chrome://extensions` and turn on Developer mode.
4. Choose "Load unpacked" and select the `dist-extension` folder.

After changing the code, build again and press the reload button on the extension's card.

Ollama refuses requests from extensions. The extension removes the `Origin` header
from its own requests to Ollama so they work. Requests from websites aren't changed.

## Structure

- `src/extension/`: the side panel, the page reader and the manifest.

- `src/core/`: data contracts, the clause splitter, detection rules and evidence
  checks. Lint rules
  keep UI code, storage and network access out.
- `src/ingest/`: checks and limits for pasted text.
- `src/providers/`: AI providers. The only code allowed to use the network.
- `src/features/`: the input form, the background analysis, the report and
  AI explanations.
- `src/app/`: page shell and theme.
- `src/styles/`: colours and base styles.
- `tests/e2e/`: browser tests against the production build.
- `public/`: security headers and the 404 page.
- `evaluation/`: agreements used to develop and test the rules. Full texts are
  copyrighted, so they stay out of git. `node evaluation/collect.mjs` downloads
  them, and `manifest.json` records what was used.

How findings are rated: [severity methodology](docs/severity-methodology.md)

How well the rules do so far: [evaluation](docs/evaluation.md)

How to publish it: [deployment](docs/deployment.md)

Security incident: [exposed Google API key](docs/security/2026-12-api-key-exposure.md)
