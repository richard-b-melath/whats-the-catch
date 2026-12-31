# Terms Analyzer

Understand before you agree.

Terms Analyzer is being rebuilt as an app that runs in the browser and helps
people understand online agreements. **There is no runnable app on this branch
yet.** The original Flask prototype remains in git history.

It will provide information, not legal advice.

## Setup

Requires Node.js 22.18 or later.

```
npm install
```

This also turns on a pre-commit hook that blocks commits containing secrets.

| Command | Purpose |
|---|---|
| `npm run scan:secrets` | Scan the current files for secrets |
| `npm run test:secrets` | Check that the hook blocks fake secrets |

Security incident: [exposed Google API key](docs/security/2026-12-api-key-exposure.md)
