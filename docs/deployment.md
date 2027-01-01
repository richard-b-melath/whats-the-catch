# Deployment

**Not deployed yet.** Publishing needs the owner's approval each time. The site is a
folder of static files with no server, database, accounts or keys.

The planned host is Cloudflare Pages on its free plan. Its limits were 20,000 files
of 25 MiB each when checked on 2026-12-31. The build has fewer than 20 files, the
largest about 1.3 MB.

## Before the first release

Decisions only the owner can make:

- [ ] Say who runs the site and how to contact them, and add it to the privacy notice.
      Many privacy laws require this.
- [ ] Get the privacy notice checked for the places the site is aimed at. Nobody has
      assessed it against GDPR or any other law.
- [ ] Choose a licence for the code, if the repository will be public.
- [ ] Choose the site name.

Checks still to do:

- [ ] Score the current rules on new agreements. See [evaluation](evaluation.md).
- [ ] Try the site in real Safari, on a real iPhone and Android phone, and with a
      screen reader. Only emulations have been tested.
- [ ] Read some PDFs published by companies.

## Release

Upload the built files directly. This doesn't need the repository to be pushed or
connected to Cloudflare. The repository's history contains
[an exposed key](security/2026-12-api-key-exposure.md), so don't make it public.

1. Run `npm ci`, `npm run check`, `npm run scan:secrets` and `npm run test:e2e`. Stop
   if any fails.
2. Run `npx wrangler pages deploy dist --project-name <name> --branch preview`. The first
   time, it asks you to sign in and create the project. This publishes a preview at an
   address that anyone who has it can open.
3. Do the checks below on the preview.
4. Run the same command with the project's production branch name.

Wrangler is Cloudflare's own tool. It isn't a dependency of this project.

In the Cloudflare dashboard, leave Web Analytics, Zaraz and anything else that adds
scripts turned off. The privacy notice says there are no analytics, and the security
headers would block them.

## After each release

- [ ] `curl -I <address>` shows every header under `/*` in `public/_headers`. If they are
      missing, take the site down. Another host won't read that file.
- [ ] The example agreement and a PDF both give a report, with no errors in the
      browser console.
- [ ] An address that doesn't exist shows "Page not found".
- [ ] The network panel shows no requests to other sites.

## Undoing a release

Check out the last good commit, build it and upload it again. Cloudflare's dashboard
also lists earlier deployments. Tabs that were already open may fail to load the PDF
reader, and the page then asks people to reload.

## Security headers

`public/_headers` is the only copy. The local preview and the browser tests use it too.

- Scripts and styles load only from the site itself. Inline and generated code is
  blocked.
- The page can contact only Ollama's two local addresses. A test keeps this in step
  with the code. **Adding an AI provider means changing the header, the privacy notice
  and the consent wording together.**
- Other sites can't embed the page in a frame.
- `Strict-Transport-Security` makes browsers use HTTPS for a year. On a custom domain,
  make sure HTTPS will keep working before you publish.

## Ollama on the published site

A published site is a different origin, so each user must add its address to
`OLLAMA_ORIGINS` and restart Ollama. Browsers may also ask for permission, and Safari is
reported to block it completely. It has been tested only from a local page.
Everything except AI explanations works without it.
