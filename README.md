<div align="center">

<img src="src/extension/public/icon-128.png" width="88" alt="">

# Terms Analyzer

**Understand before you agree.**

A Chrome extension that reads the terms, privacy and cookie policy on a page<br>
and shows you, in seconds, what to watch out for.

[Install](#install) · [What it does](#what-it-does) · [Privacy](#your-privacy) · [How good is it?](#how-good-is-it) · [Develop](#develop)

![Licence: MIT](https://img.shields.io/badge/licence-MIT-2563eb) ![Chrome 123 or later](https://img.shields.io/badge/Chrome-123%2B-2563eb) ![English and German](https://img.shields.io/badge/reads-English%20%2B%20German-2563eb) ![Runs on your computer](https://img.shields.io/badge/runs-on%20your%20computer-15803d)

<img src="docs/images/hero.png" alt="Terms of a made-up plant shop, with the side panel next to them showing a two-sentence summary, six picture tiles and a list of dangers" width="900">

</div>

## What it does

- **Short answer first.** Two sentences and six tiles: your money, data, content, account, rights and losses.
- **17 kinds of danger, rated High, Medium or Low.** Automatic renewals, closed accounts, shared data, lost rights and more.
- **Proof for every warning.** Tap one to see the exact words, and jump to them on the page.
- **Ask a question.** "Can I get my money back?" The answer shows the wording it is based on.
- **Checks everything at once.** On a sign-up page, one button reads the linked terms, privacy and cookie policies.
- **English and German.** Explanations are in English, quotes stay as written.

<table>
  <tr>
    <th>Tap a danger</th>
    <th>Dark mode</th>
  </tr>
  <tr>
    <td><img src="docs/images/danger.png" width="360" alt="An open danger with what could happen, what to do and the highlighted quote"></td>
    <td><img src="docs/images/dark.png" width="360" alt="The same result in dark mode"></td>
  </tr>
</table>

### Cookie pop-ups, decoded

What accepting really means, and which button refuses. It never clicks anything for you.

<img src="docs/images/cookies.png" alt="A cookie pop-up, and the panel saying: shows you targeted ads, builds a profile of you, shares with other companies, measures what you do. To refuse, choose Only necessary" width="900">

## Install

It isn't in the Chrome Web Store. You build it once on your computer, which takes two commands.

**1. Get the code.** Install [Node.js](https://nodejs.org) 22.18 or later. Then choose **Code → Download ZIP** on this page and unzip it, or clone the repository.

**2. Build it.** Open a terminal in that folder and run:

```
npm install
npm run build:extension
```

**3. Add it to Chrome.**

1. Open `chrome://extensions`
2. Turn on **Developer mode** (top right)
3. Click **Load unpacked** and choose the `dist-extension` folder
4. Pin the icon from the puzzle-piece menu

Keep the folder, because Chrome loads the extension from it.

**4. Add the AI (optional).** The dangers and ratings work without AI. For summaries and questions, install [Ollama](https://ollama.com), which is free and runs on your computer, and download a model (about 5 GB):

```
ollama pull qwen3:8b
```

**Now open any terms page and click the icon,** or press `Alt+Shift+T`.

<details>
<summary><strong>Something doesn't work?</strong></summary>

- **`fatal: not in a git directory` while installing:** harmless. It appears when you use the ZIP.
- **"New site" or "Click the icon to scan":** Chrome gives access only after you click the icon on each new site.
- **No summary:** check that Ollama is running and that `ollama list` shows a model.
- **The AI is slow:** long agreements can take a minute or more, depending on your computer. The dangers appear straight away.
- **After an update:** build again, then press the reload button on the card in `chrome://extensions`.
- **Other browsers:** Edge, Brave and similar browsers may work, but only Chromium is tested.

</details>

## Your privacy

- **Nothing leaves your computer.** There's no server, account or tracking. The AI runs locally, and models that Ollama would run in its cloud are blocked.
- **Nothing is saved.** Close the panel and the result is gone.
- **It can't watch you browse.** It reads a page only when you click the icon. To read a linked policy, Chrome asks you first, and that access is removed afterwards.

## How it works

1. **Fixed rules find and rate the dangers.** The same text always gives the same result. The levels follow a [published method](docs/severity-methodology.md).
2. **AI adds the summary,** extra points and answers. It can't change what the rules found, and a quote is shown only if it's really on the page.

## How good is it?

We tested the rules on parts of real agreements they hadn’t seen before:

|                       | Warnings that were right | Listed dangers it found |
| --------------------- | ------------------------ | ----------------------- |
| English, 5 agreements | 96%                      | 70%                     |
| German, 3 agreements  | 85%                      | 58%                     |

The rules have been improved since, but not tested again on new agreements. The tests are small, and no lawyer has checked them. [Full results](docs/evaluation.md)

**So it misses things.** "None found" doesn't mean an agreement is safe. It also can't read PDFs, Chrome's own pages, or cookie pop-ups that come from another company's site.

> Terms Analyzer gives information, not legal advice.

## Develop

Ideas, bug reports and pull requests are welcome. Agreements where it misses something help most: open an issue with the link and the sentence.

| Command                   | What it does                                                               |
| ------------------------- | -------------------------------------------------------------------------- |
| `npm run build:extension` | Build the extension into `dist-extension/`                                 |
| `npm run check`           | Types, lint, formatting, unit tests and builds                             |
| `npm run test:e2e`        | Browser tests (first run `npx playwright install chromium firefox webkit`) |
| `npm run scan:secrets`    | Look for secrets in the files                                              |
| `npm run dev`             | Start the web version, where you paste text or open a PDF                  |

<details>
<summary><strong>Where things are</strong></summary>

- `src/extension/`: the side panel, the page reader and the manifest
- `src/core/`: the rules, severity ratings, quote checks and AI prompts
- `src/providers/`: the connection to Ollama, the only code that uses the network
- `src/features/`, `src/app/`, `src/ingest/`: the web version
- `tests/e2e/`: browser tests
- `evaluation/`: labelled agreements. Their texts are copyrighted, so they aren't included; `node evaluation/collect.mjs` downloads them
- `docs/`: [severity method](docs/severity-methodology.md), [evaluation](docs/evaluation.md), [hosting the web version](docs/deployment.md), [security incident](docs/security/2026-12-api-key-exposure.md)

Installing turns on a pre-commit hook that blocks commits containing secrets.

Ollama refuses requests from extensions, so the extension removes the `Origin` header from its own requests to Ollama. Requests from websites aren't changed.

The original Flask prototype is in the Git history.

</details>

## Licence

[MIT](LICENSE). Free to use, change and share.
