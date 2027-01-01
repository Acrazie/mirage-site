# Repository instructions

This repository builds the public static website for Mirage (`Acrazie/mirage-site`).

## Architecture and constraints

- Static multi-page site built with **Astro** (`output: 'static'`), TypeScript, native CSS custom properties, and **Bun 1.5.0**.
- Four routes: `/`, `/install`, `/workflows`, and `/reference`.
- `src/assets/` is reserved exclusively for synchronization-owned upstream assets (`mirage.svg`, `diagrams/*.svg`, `mirage-banner.webp`, `mirage-banner.png`). Do not place hand-authored files in `src/assets/`.
- Dark-only visual identity matching `Acrazie/mirage` (`#141416`, `#0e0e10`, `#f5f4f2`, `#b5b4b8`, `#858488`, `#414145`, `#2a2a2e`, `#ff542c`, `#ff623f`). Self-hosted fonts live in `public/fonts/` with `OFL.txt`. No external font CDNs.
- Keep zero runtime Cloudflare-specific APIs and never commit Cloudflare credentials.

## Commands

```sh
bun install --frozen-lockfile --ignore-scripts
bun run check
bun run test:sync
```

- `bun run check` runs `check:types`, `check:sync`, `build`, and `check:site` offline with zero network calls.
- `bun run sync:mirage -- --source <clean-mirage-checkout> [--derivatives-dir <external-dir>] [--ack-factual-reconciled]` updates upstream provenance from committed Git objects only.

## Hosting notes

Cloudflare Pages builds from `main` using Bun `1.5.0`, `bun install --frozen-lockfile --ignore-scripts`, `bun run build`, and output directory `dist`. Requiring GitHub Actions `bun run check` before merge is a human-configured branch-protection setting.
