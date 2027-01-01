# Repository instructions

This repository builds the public static website for Mirage (`Acrazie/mirage-site`).

## Architecture and constraints

- Static multi-page site built with **Astro** (`output: 'static'`), TypeScript, native CSS custom properties, and **Bun 1.5.0**.
- Five indexable HTML routes: `/`, `/install`, `/workflows`, `/reference`, `/agents`; non-indexable error page `/404.html`; discovery/agent endpoints `/llms.txt`, `/llms-full.txt`, `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`.
- `src/assets/` is reserved exclusively for synchronization-owned upstream assets (`mirage.svg`, `diagrams/*.svg`, `mirage-banner.webp`, `mirage-banner.png`). Do not place hand-authored files in `src/assets/`.
- Dark-only visual identity matching `Acrazie/mirage` (`#141416`, `#0e0e10`, `#f5f4f2`, `#b5b4b8`, `#858488`, `#414145`, `#2a2a2e`, `#ff542c`, `#ff623f`). Self-hosted fonts live in `public/fonts/` with `OFL.txt`. No external font CDNs.
- Keep strict CSP compatibility (`script-src 'self'; style-src 'self'`): zero inline `style="..."` attributes, zero `<style>` tags, zero inline `on*` handlers, zero executable inline `<script>` tags.
- Never commit Dokploy webhook tokens or Cloudflare credentials.

## Commands

```sh
bun install --frozen-lockfile --ignore-scripts
bun run test:sync
bun run check
docker build --target runtime -t mirage-site-ci .
bun run verify:container
```

- `bun run test:sync` runs without pre-existing `dist/`.
- `bun run check` runs `check:types`, `check:sync` (16 tracked assets), `build`, and `check:site` offline with zero network calls.
- `bun run sync:mirage -- --source <clean-mirage-checkout> [--derivatives-dir <external-dir>] [--ack-factual-reconciled]` updates upstream provenance from committed Git objects only.
- `bun run verify:container` runs the single authoritative 7-class HTTP/security/cache/MIME verification matrix against `mirage-site-ci`.

## Hosting notes

Production runs on the maintainer's Netcup VPS via Dokploy (`https://mirage.acrazie.dev`, multi-stage `Dockerfile` target `runtime`, `nginxinc/nginx-unprivileged` on port `8080`, `USER 101:101`, `/healthz`). `.github/workflows/deploy.yml` gates the Dokploy webhook (`https://ci-deploy.acrazie.dev`) behind `check` on `main` (`environment: production`). See [README.md](README.md) for the exact human setup and post-deploy checklists.
