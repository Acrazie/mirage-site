# Mirage Website (`Acrazie/mirage-site`)

Public static developer website for the [Mirage](https://github.com/Acrazie/mirage) workflow plugin (`v3.5.1`).

Built with Astro (`output: 'static'`), TypeScript, native CSS custom properties, self-hosted fonts (`Public Sans` and `JetBrains Mono`), and Bun `1.5.0`. Hosted in production as an unprivileged Nginx container on the maintainer's Netcup VPS (`https://mirage.acrazie.dev`) via Dokploy.

## Routes and endpoints

**Indexable HTML routes (5):**

- `/` — Visual-first landing page (6 concise sections: hero, visual proof, client switcher, scripted lifecycle walkthrough, architecture snapshot, explore links).
- `/install` — Installation, update, verification, and troubleshooting for Codex, Claude Code, Cursor, and Antigravity.
- `/workflows` — All seven Mirage workflow subjects (`Investigation`, `Shape`, `Design`, `Build & Debug`, `Verification`, `Multiple PRs`, `Catch Up`).
- `/reference` — Five public entries, core boundaries, portable `setup` Lot C guardrails, verbatim 3-channel `Reviewer` isolation matrix, and links to upstream guides.
- `/agents` — Human-facing guide to Mirage's machine-readable documentation with copyable `SITE_URL`-resolved links.

**Error page (1, non-indexable):**

- `/404.html` — Custom HTTP `404` page (`noindex, nofollow`, no canonical or JSON-LD).

**Discovery and agent endpoints (5):**

- `/llms.txt` — Concise Markdown index for coding agents and LLMs.
- `/llms-full.txt` — Self-contained plain-Markdown technical reference for coding agents and LLMs.
- `/robots.txt` — Crawler rules and `Sitemap:` reference.
- `/sitemap.xml` — Sitemaps 0.9 XML listing the 5 canonical routes (excluding `/404.html`).
- `/manifest.webmanifest` — Web app manifest referencing `/favicon.svg` and `/apple-touch-icon.png`.

## Local development and verification

```sh
bun install --frozen-lockfile --ignore-scripts
bun run dev
bun run test:sync
bun run check
```

`bun run test:sync` runs without requiring pre-existing `dist/`. `bun run check` runs completely offline (once dependencies are installed) and executes:

1. `bun run check:types` — Astro and TypeScript strict checking.
2. `bun run check:sync` — Offline source-tree SHA-256, exact path-mapping, shared-source digest, and byte-budget verification across all 16 tracked assets in `src/data/mirage-source.json`.
3. `bun run build` — Static Astro build into `dist/`.
4. `bun run check:site` — Offline `dist/` validation for routes/fragments, SEO metadata, JSON-LD, `robots.txt`, `sitemap.xml`, `manifest.webmanifest`, `llms.txt`, `llms-full.txt`, home word-count caps, strict CSP HTML hygiene, allowlisted typed outbound GitHub URLs, emitted asset byte parity, and SVG accessibility attributes.

To build and verify the production Nginx container locally using the single authoritative 7-class matrix:

```sh
docker build --target runtime -t mirage-site-ci .
bun run verify:container
```

## Synchronizing with `Acrazie/mirage`

`src/assets/` is reserved exclusively for synchronization-owned files.

```sh
bun run sync:mirage -- --source /path/to/clean/mirage [--derivatives-dir /path/to/regenerated-derivatives] [--ack-factual-reconciled]
```

- Reads upstream bytes and `blob`/`tree` types strictly from committed Git objects at `HEAD`.
- Rejects dirty upstream checkouts and dirty sync-owned paths in this repository.
- Refuses to advance `upstream.commit` on any factual-doc change without `--ack-factual-reconciled`.
- Refuses to advance when any derivative source changed without `--derivatives-dir` providing compliant regenerated candidates (`<= maxBytes`, valid format signature, `1200x630` PNG for `og-image.png`, `180x180` PNG for `apple-touch-icon.png`). When `docs/mirage.svg` changes, both `favicon.svg` and `apple-touch-icon.png` are required.
- If interrupted mid-promotion, `bun run check:sync` fails; recover only sync-owned paths with:

```sh
git checkout -- src/assets/ public/favicon.svg public/og-image.png public/apple-touch-icon.png src/data/mirage-source.json
```

## Netcup VPS deployment (Dokploy + GitHub Actions)

CI/CD runs via `.github/workflows/deploy.yml`:

- Job `check` runs on PRs to `main`, pushes to `main`, and `workflow_dispatch`: `bun install --frozen-lockfile --ignore-scripts`, `bun run test:sync`, `bun run check`, `docker build --target runtime`, and `bun run verify:container`.
- Job `deploy` runs only after `check` succeeds on `refs/heads/main` (`push` or `workflow_dispatch`) inside GitHub environment `production` with serialized concurrency (`cancel-in-progress: false`). It rejects redirects (no `curl -L`) and accepts only HTTP `200`, `201`, `202`, or `204`.

> **Revision-race limitation:** Because Dokploy pulls `main` by branch rather than an immutable registry digest, an allowlisted webhook response indicates webhook acceptance only (not completion or exact commit identity). Do **not** attach an independent GitHub push webhook to Dokploy; enable `main` branch protection and check the deployed commit SHA in Dokploy logs after deploys.

### Human setup checklist

1. **Cloudflare DNS / Tunnel:** No action needed for `mirage.acrazie.dev` (covered by the existing `*.acrazie.dev` wildcard DNS + `netcup-vps` tunnel → Traefik `:443`).
2. **GitHub (`Acrazie/mirage-site`):**
   - Authorize the `Acrazie-Dokploy` GitHub App on the repository.
   - Enable branch protection on `main` requiring the `check` workflow job.
   - Create environment `production` restricted to branch `main` with secrets: `DOKPLOY_DEPLOY_URL`, `CLOUDFLARE_ACCESS_CLIENT_ID`, `CLOUDFLARE_ACCESS_CLIENT_SECRET`.
3. **Dokploy UI:**
   - Create Application linked to `Acrazie/mirage-site`, branch `main`, Build Type `Dockerfile`, Docker Build Stage `runtime`.
   - Enable **`Auto Deploy: ON`** and `Trigger Type: On Push` (required by Dokploy's webhook handler; do not add a separate GitHub push webhook).
   - Add domain `mirage.acrazie.dev`, Path `/`, Port **`8080`**, **`HTTPS: ON`**, certificate `None`/default Traefik Origin CA (do **not** select Let's Encrypt).
   - Copy the webhook URL and replace its private Tailscale host with **`https://ci-deploy.acrazie.dev`** when saving `DOKPLOY_DEPLOY_URL` in GitHub.
4. **Uptime Kuma:** Add an HTTP(s) monitor on `https://mirage.acrazie.dev/healthz` (60s interval, Telegram alert).

### Post-deploy verification checklist

1. Confirm the deployed commit SHA in Dokploy deployment logs matches the checked `main` commit.
2. Confirm `/`, `/install`, `/workflows`, `/reference`, and `/agents` return HTTP `200` over valid TLS with zero redirects, zero CSP/console errors, and no `X-Robots-Tag`.
3. Verify `<link rel="canonical">`, `meta[property="og:url"]`, `og:image`, JSON-LD, `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/llms-full.txt`, and `/manifest.webmanifest` resolve to `https://mirage.acrazie.dev`.
4. Verify `/does-not-exist` returns HTTP `404` with the custom error page, `Cache-Control: no-store`, and `X-Robots-Tag: noindex, nofollow`.
5. Confirm client switching (`?client=`, `#<id>` on `/install`), copy feedback (including `/agents`), mobile menu `Escape` focus restoration, and scripted walkthrough controls work on the live origin.
6. Note that HTML uses `public, max-age=0, must-revalidate` to reduce stale-document exposure across deploys; an already-open tab may still request a removed hashed asset until refreshed.

## Rollback

1. **Initial migration failure (no prior Dokploy deployment):** Before cutover, record the existing public destination, DNS, and routing state. On failure, disable the new Dokploy application or remove its domain binding so Traefik stops routing `mirage.acrazie.dev`. Restore the prior destination if one existed; otherwise the hostname stays intentionally offline until retry.
2. **Subsequent deployment failure (prior known-good Dokploy deployment exists):** Redeploy/restore the previous known-good deployment in Dokploy UI, then revert the offending commit on `main` so future pushes do not re-publish the broken revision.
3. **Domain, Traefik, or Cloudflare routing changes:** Revert routing configuration independently of application commits and verify TLS, canonical origin, security headers, and availability.

## License

Released under the [MIT license](LICENSE).
