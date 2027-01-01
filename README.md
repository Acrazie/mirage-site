# Mirage Website (`Acrazie/mirage-site`)

Public static developer website for the [Mirage](https://github.com/Acrazie/mirage) workflow plugin.

Built with Astro (`output: 'static'`), TypeScript, native CSS custom properties, self-hosted fonts (`Public Sans` and `JetBrains Mono`), and Bun `1.5.0`.

## Routes

- `/` — Editorial overview, read-only vs. spec-gated contract, client selector, scripted lifecycle walkthrough, five public entries, architecture, honest host limits, and next steps.
- `/install` — Installation, verification, update, and troubleshooting for Codex, Claude Code, Cursor, and Antigravity.
- `/workflows` — All seven Mirage workflow subjects (`Investigation`, `Shape`, `Design`, `Build & Debug`, `Verification`, `Multiple PRs`, `Catch Up`).
- `/reference` — Five public entries, core boundaries, portable `setup` Lot C guardrails, 3-channel `Reviewer` isolation matrix, and links to upstream guides.

## Local development and verification

```sh
bun install --frozen-lockfile --ignore-scripts
bun run dev
bun run check
bun run test:sync
```

`bun run check` runs completely offline (once dependencies are installed) and executes:

1. `bun run check:types` — Astro and TypeScript strict checking.
2. `bun run check:sync` — Offline source-tree SHA-256 and derivative byte-budget verification against `src/data/mirage-source.json`.
3. `bun run build` — Static Astro build into `dist/`.
4. `bun run check:site` — Offline `dist/` validation for internal routes/fragments, slashless canonical/OG metadata, allowlisted typed outbound GitHub URLs, emitted asset byte parity/budgets, and SVG accessibility attributes.

## Synchronizing with `Acrazie/mirage`

`src/assets/` is reserved exclusively for synchronization-owned files.

```sh
bun run sync:mirage -- --source /path/to/clean/mirage [--derivatives-dir /path/to/regenerated-derivatives] [--ack-factual-reconciled]
```

- Reads upstream bytes and `blob`/`tree` types strictly from committed Git objects at `HEAD`.
- Rejects dirty upstream checkouts and dirty sync-owned paths in this repository.
- Refuses to advance `upstream.commit` on any factual-doc change without `--ack-factual-reconciled`.
- Refuses to advance when any derivative source changed without `--derivatives-dir` providing compliant regenerated candidates (`<= maxBytes`, valid format signature, `1200x630` PNG for `og-image.png`).
- If interrupted mid-promotion, `bun run check:sync` fails; recover only sync-owned paths with:

```sh
git checkout -- src/assets/ public/favicon.svg public/og-image.png src/data/mirage-source.json
```

## Cloudflare Pages deployment

| Setting | Value |
| --- | --- |
| Bun version | `1.5.0` (`BUN_VERSION=1.5.0`) |
| Install command | `bun install --frozen-lockfile --ignore-scripts` |
| Build command | `bun run build` |
| Build output directory | `dist` |
| Canonical URL env var | `SITE_URL` (default: `https://mirage-site.pages.dev`) |

Live project provisioning, custom-domain DNS binding, and enabling GitHub branch protection requiring CI (`bun run check`) on `main` are human-gated actions.

### Post-deploy verification checklist

1. Confirm `/`, `/install`, `/workflows`, and `/reference` return HTTP 200 with zero console errors.
2. Verify `<link rel="canonical">` and `meta[property="og:url"]` resolve to the deployed `SITE_URL` (`SITE_URL + "/"` on `/`, slashless on `/install`, `/workflows`, `/reference`).
3. Verify `meta[property="og:image"]` resolves to `SITE_URL + "/og-image.png"` and serves a valid `1200x630` PNG.
4. Confirm client switching (`?client=`, `#<id>` on `/install`), copy feedback, mobile menu `Escape` restoration, and scripted walkthrough controls work on the live origin.

## Rollback

- **Subsequent releases:** Roll back to the previous deployment in Cloudflare Pages, then revert the offending commit on `main` before the next push so auto-deploy does not re-publish the bad release.
- **Initial release:** Disable or delete the Cloudflare Pages project.
- **Custom domain / DNS:** Revert DNS records manually and account for TTL propagation separately from deployment rollback.

## License

Released under the [MIT license](LICENSE).
