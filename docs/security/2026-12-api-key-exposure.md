# Exposed Google API key

| | |
|---|---|
| **Status** | **Open: the key has not been revoked** |
| **Found** | 2026-12-31, during the project audit |
| **Exposed since** | 2025-02-28 (commit `1ff2fc0`, first upload) |
| **Last confirmed active** | 2026-12-31 |

## What happened

A Google API key was hardcoded in `app.py` and committed in the first upload.
It stayed in every version of the file until it was removed on the
`rebuild/static-app` branch. The key is deliberately not repeated here.

## Impact

- Anyone with access to the repository or a copy of its history can use the key
  and consume the owner's quota or billing.
- The repository returned 404 to signed-out visitors on 2026-12-31. Whether it
  was public before then is unknown, so the key should be treated as leaked.
- The old app had no login or rate limit. Anyone who could reach a deployed copy
  could also spend the key's quota.
- Misuse has not been investigated. Only the owner can see the usage records.

## Done

- Removed the old application, and the key with it, from the rebuild branch.
- Did not move the key to an environment variable or any other configuration.
- Added a pre-commit hook that scans staged content, and a matching CI job.

## Owner actions

- [ ] Revoke the key in Google AI Studio or Google Cloud Console.
- [ ] Check its usage and billing for activity you don't recognise.
- [ ] Confirm whether the repository was ever public or forked.
- [ ] Remove the key from any old Vercel project, and take that deployment down.

## Remaining exposure

- The key is still in git history and on the `main` branch. Revoking it is the
  fix. Rewriting history would not reach existing clones.
- The `legacy-flask` archive tag must not be created until the key is revoked.
- The pre-commit hook can be skipped with `--no-verify`. CI catches that only
  after a push.
