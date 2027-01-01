---
name: verify-mirage-site
description: Run the complete Mirage website verification sequence (unit tests without dist, offline build/site audit, SITE_URL override, Docker runtime container matrix, and headless Chromium checks).
---

# Verify Mirage Site

Run from `/Users/acrazie/Documents/ProjectPerso/mirage-site`:

1. Clean unit tests (proving import-time safety without `dist/`):
   ```sh
   rm -rf dist && bun run test:sync
   ```
2. Offline build, typecheck, 16-asset sync check, and SEO/CSP/LLM audit:
   ```sh
   bun run check
   ```
3. Origin override propagation check, then restore default build:
   ```sh
   SITE_URL=https://example.test bun run check
   bun run check
   ```
4. Production container build and 7-class HTTP/security/cache/MIME matrix:
   ```sh
   docker build --target runtime -t mirage-site-ci .
   bun run verify:container
   ```
   *(If local Docker uses OrbStack builder: `docker buildx build --builder orbstack --load --target runtime -t mirage-site-ci .`.)*
5. Headless Chromium responsive, CSP console, and keyboard verification across all 6 rendered pages (`/`, `/install`, `/workflows`, `/reference`, `/agents`, `/404.html`) at `1440x900`, `880x900`, and `390x844` plus `/does-not-exist` against the running Nginx container.
