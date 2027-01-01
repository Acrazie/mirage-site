# Mirage Public Website (`Acrazie/mirage-site`)

## Problem

Mirage (`Acrazie/mirage`, currently `v3.5.1`) is documented solely through GitHub Markdown files and static diagrams. Developers evaluating Mirage need a dedicated public website in English that communicates what Mirage does within three seconds, demonstrates its spec-gated human-approval workflow with concrete commands and limits, and gives direct installation and reference guidance across all four supported clients (`Codex`, `Claude Code`, `Cursor`, `Antigravity`).

Hosting the website in a separate public repository (`Acrazie/mirage-site`) decouples web deployment and frontend dependencies from the zero-dependency plugin tree, while requiring an explicit, deterministic provenance mechanism so website facts, commands, and diagrams do not silently drift from `Acrazie/mirage`.

## Prior decisions

Read-only scan of `Acrazie/mirage` (`docs/specs/`, 50 specifications scanned via `spec-integrity.mts scan-specs`, `complete: true`, `unsafeEntries: []`, base commit `515c09b9bd0213a6330f8d92640bbc1eed23ddcd`, Mirage `3.5.1`). Because `Acrazie/mirage-site` is a greenfield repository, there are no prior local specs in the target repository; cross-repository upstream decisions governing branding, commands, and claims are recorded below:

| Upstream record (`Acrazie/mirage`) | Decision & reason | Disposition |
| --- | --- | --- |
| `docs/specs/2027/01/2027-01-01-mirage-visual-identity.md` (body SHA-256 `85f9084127fa70d739fa3e3fdf2ef27e6d0782ff4669bab5c33570e56c54d3f9`) | Approved reflected-M mark (`docs/mirage.svg`, `docs/mirage.png`), twin-arches banner (`docs/mirage-banner.png`), dark neutral canvas (`#141416`), warm light ink (`#f5f4f2`), muted gray (`#b5b4b8`), gray lines (`#414145`/`#858488`), single vermilion accent (`#ff542c`/`#ff623f`), `Public Sans` + monospace, open layouts without outlined card grids or triangular arrowheads. | **Preserved & Extended** — Reused verbatim as the website's dark-only visual system and extended to multi-page web typography, spacing, and interactive controls. |
| `docs/specs/2026/12/2026-12-28-shape-skill.md` | Five public entries (`mode`, `shape`, `setup`, `retro`, `help`), explicit invocation only, no workers or autonomous loops. | **Preserved** — Website copy and navigation reflect exactly these five entries and boundaries. |
| `docs/specs/2026/12/2026-12-29-native-typescript-and-ci-unification.md` | Four zero-dependency Native TypeScript tools (`spec-integrity.mts`, `watch-pr.mts`, `mirage-config.mts`, `retro-signals.mts`) plus `_confined.mts`. | **Preserved** — Website architecture and walkthrough cite exact tool names. |
| `docs/01-install.md`, `docs/05-how-mirage-works.md`, `docs/06-reference.md` (at `515c09b9bd0213a6330f8d92640bbc1eed23ddcd`) | Exact install/update commands per client, 30 functional files + 4 native manifests, and honest 3-channel `Reviewer` isolation reality (including `Unverified` and Antigravity's policy-only status). | **Preserved** — Website never softens, omits, or invents host isolation guarantees or CLI commands. |

## Scope and non-goals

### In scope

1. **New public repository `Acrazie/mirage-site`** (MIT license) containing a static multi-page developer website in plain B2 English, built with **Astro** (`output: 'static'`), TypeScript, native CSS custom properties, and **Bun 1.5.0** with a committed `bun.lock`.
2. **Four focused pages** with deep-linkable anchors and shared dark editorial layout:
   - `/` — Editorial product landing page (at least 8 distinct content sections including the opening, excluding navigation, dividers, notes, credits, dialogs, and footer).
   - `/install` — Interactive client-filtered installation, verification, update, and troubleshooting guide (`Codex`, `Claude Code`, `Cursor`, `Antigravity`). Troubleshooting explicitly covers duplicate providers, `setup` diagnostics, and the `shape` entry.
   - `/workflows` — Visual walkthrough of all seven documented Mirage workflow subjects (`Investigation`, `Shape`, `Design`, `Build & Debug`, `Verification`, `Multiple PRs`, `Catch Up`) integrating Mirage's dark SVG diagrams.
   - `/reference` — Complete public-entry table, core boundaries, portable target-repo guardrails (`setup` Lot C), honest 3-channel `Reviewer` isolation matrix, and direct outbound links to `Acrazie/mirage` for contributing (`docs/07-contributing.md`), deep verification (`docs/08-verification.md`), and changelog (`CHANGELOG.md`).
3. **Two purposeful interactive surfaces** built with minimal vanilla JS islands (zero SPA framework runtime):
   - **Global Client Selector** (`Codex`, `Claude Code`, `Cursor`, `Antigravity`) that updates command prefixes (`$mirage:` vs `/mirage:`) and install/update commands consistently across the page, provides copy-to-clipboard buttons with visible feedback, resolves selection via deterministic precedence, and server-renders all four clients visibly when JS is disabled.
   - **Scripted Lifecycle Walkthrough** on `/` (explicitly labeled as a scripted simulation, never claiming live LLM execution) demonstrating permitted `(path, scenario)` states for `Read-only consultation` vs `Spec-gated change` with real `spec-integrity.mts` stages (`hash`, fresh `Reviewer`, separate spec approval and implementation authorization, `verify-spec`/`verify-consent`, `Verifier`, Draft PR) and failure modes (`hash-drift`, `two-failures`).
4. **Deterministic upstream provenance and local sync tool** (`scripts/sync-mirage.ts` + `src/data/mirage-source.json`) pinning upstream version/commit, full-file SHA-256 digests of factual upstream source documents, 11 exact copied SVGs, 4 generated web derivatives with byte budgets, and verified outbound `Acrazie/mirage` paths.
5. **Minimal repository and CI baseline**: `AGENTS.md`, `.mirage/config.toml`, `LICENSE` (MIT), `bun.lock`, Cloudflare Pages static deployment configuration (`dist/`), configurable `SITE_URL` (defaulting to `https://mirage-site.pages.dev` until a custom domain is attached), and `.github/workflows/ci.yml` installing with `bun install --frozen-lockfile --ignore-scripts` and running `bun run check` (typecheck, `check:sync`, Astro static build, `check:site`).

### Non-goals

- Mirroring or rewriting all 9 Markdown guides from `Acrazie/mirage/docs/` (especially `07-contributing.md` and `08-verification.md`, which stay canonical on GitHub).
- Light-mode theme or theme-toggle control (strictly dark-only, matching Mirage's dark visual identity and `leonlin.de` dark editorial restraint).
- Blog, changelog feed, search engine backend, user accounts, analytics/tracking scripts, or cookie banners.
- Automated cross-repo GitHub dispatch bots or live network fetches during builds or offline checks.
- Modifying any file inside `Acrazie/mirage`.

## Architecture and contracts

### Repository layout (`Acrazie/mirage-site`)

```text
.
├── .github/workflows/ci.yml
├── .mirage/config.toml
├── AGENTS.md
├── LICENSE
├── README.md
├── astro.config.mjs
├── bun.lock
├── bunfig.toml
├── package.json
├── tsconfig.json
├── docs/
│   └── specs/
│       └── 2027/01/2027-01-01-mirage-website.md
├── public/
│   ├── favicon.svg                  # generated derivative of docs/mirage.svg (<= 4 KB / 4,096 B)
│   ├── fonts/                       # self-hosted Public Sans + monospace + OFL.txt
│   └── og-image.png                 # generated 1200x630 derivative of docs/mirage-banner.png (<= 250 KB / 256,000 B)
├── scripts/
│   ├── sync-mirage.ts               # explicit local sync & drift checker against Acrazie/mirage
│   └── check-site.ts                # offline validator for dist/ HTML links, anchors, allowlisted outbound URLs, assets & budgets
└── src/
    ├── assets/
    │   ├── mirage-banner.webp       # generated derivative of docs/mirage-banner.png (<= 250 KB / 256,000 B)
    │   ├── mirage-banner.png        # generated fallback of docs/mirage-banner.png (<= 350 KB / 358,400 B)
    │   ├── mirage.svg               # exact copy of docs/mirage.svg (1 of 11 copied SVGs)
    │   └── diagrams/                # exact copies of docs/first-task.svg + 9 docs/diagrams/*.svg (10 of 11 copied SVGs)
    ├── components/
    │   ├── SiteHeader.astro
    │   ├── SiteFooter.astro
    │   ├── ClientSwitcher.astro
    │   ├── LifecycleWalkthrough.astro
    │   └── DiagramFigure.astro
    ├── data/
    │   ├── mirage-source.json       # pinned upstream metadata, factualDocs, copiedAssets, generatedDerivatives, verifiedOutboundPaths
    │   ├── clients.ts               # typed client union & verified install/update/prefix records
    │   └── walkthrough.ts           # typed state machine for the scripted lifecycle walkthrough
    ├── layouts/
    │   └── BaseLayout.astro
    ├── pages/
    │   ├── index.astro
    │   ├── install.astro
    │   ├── workflows.astro
    │   └── reference.astro
    └── styles/
        ├── tokens.css               # Mirage dark palette, type scale, spacing scale
        ├── base.css                 # typography, layout primitives, focus & reduced-motion rules
        └── components.css           # header, menu fold, controls, tables, interactive walkthrough
```

### Authoritative asset inventory and byte budgets

All **15** upstream-derived assets (11 exact copies + 4 generated web derivatives) are tracked in `src/data/mirage-source.json` and checked offline by `bun run check:sync`:

- **11 exact upstream SVG copies (`copiedAssets`):**
  1. `src/assets/mirage.svg` ← `docs/mirage.svg`
  2. `src/assets/diagrams/first-task.svg` ← `docs/first-task.svg`
  3. `src/assets/diagrams/approval.svg` ← `docs/diagrams/approval.svg`
  4. `src/assets/diagrams/build.svg` ← `docs/diagrams/build.svg`
  5. `src/assets/diagrams/clients.svg` ← `docs/diagrams/clients.svg`
  6. `src/assets/diagrams/delivery.svg` ← `docs/diagrams/delivery.svg`
  7. `src/assets/diagrams/design.svg` ← `docs/diagrams/design.svg`
  8. `src/assets/diagrams/entry.svg` ← `docs/diagrams/entry.svg`
  9. `src/assets/diagrams/overview.svg` ← `docs/diagrams/overview.svg`
  10. `src/assets/diagrams/routing.svg` ← `docs/diagrams/routing.svg`
  11. `src/assets/diagrams/verification.svg` ← `docs/diagrams/verification.svg`
- **4 generated web derivatives (`generatedDerivatives`), each recording `sourcePath`, `sourceSha256`, `outputSha256`, and `maxBytes`:**

| Output path | Upstream source | Dimensions / format | Max bytes (`maxBytes`) |
| --- | --- | --- | --- |
| `src/assets/mirage-banner.webp` | `docs/mirage-banner.png` | Responsive WebP | `256000` (250 KB) |
| `src/assets/mirage-banner.png` | `docs/mirage-banner.png` | Compressed fallback PNG | `358400` (350 KB) |
| `public/og-image.png` | `docs/mirage-banner.png` | `1200x630` PNG | `256000` (250 KB) |
| `public/favicon.svg` | `docs/mirage.svg` | SVG icon | `4096` (4 KB) |

### Data and state contracts

1. **Upstream provenance (`src/data/mirage-source.json` + `scripts/sync-mirage.ts`):**
   - `mirage-source.json` contains **five top-level keys**:
     1. `upstream`: `{ repository: "Acrazie/mirage", version: "3.5.1", commit: "515c09b9bd0213a6330f8d92640bbc1eed23ddcd" }`.
     2. `factualDocs`: map of full-file SHA-256 digests for `mirage/plugin.json`, `docs/01-install.md`, `docs/02-first-task.md`, `docs/03-workflows.md`, `docs/04-multiple-prs.md`, `docs/05-how-mirage-works.md`, and `docs/06-reference.md` at the pinned commit.
     3. `copiedAssets`: map of all 11 exact upstream SVG copies with `{ upstreamPath, sha256 }`.
     4. `generatedDerivatives`: map of all 4 web derivatives with `{ sourcePath, sourceSha256, outputSha256, maxBytes }`.
     5. `verifiedOutboundPaths`: sorted array of typed entries `{ path, type: "blob" | "tree" }` for exact `Acrazie/mirage` repository paths verified to exist in the committed Git tree at the pinned commit (for example `{ path: "docs/07-contributing.md", type: "blob" }`, `{ path: "docs/08-verification.md", type: "blob" }`, `{ path: "CHANGELOG.md", type: "blob" }`, `{ path: "LICENSE", type: "blob" }`, plus any linked directory or file paths).
   - `bun run check:sync` runs 100% offline (zero network) and validates **source-tree integrity**: JSON schema, exact SHA-256 parity of all 11 `copiedAssets` SVGs and all 4 `generatedDerivatives` against `src/data/mirage-source.json`, and `maxBytes` strictly for the 4 `generatedDerivatives`. Trust boundary: offline `check:sync` proves local asset parity and schema consistency, whereas upstream factual accuracy relies on running `sync:mirage` against a clean upstream commit and explicit human reconciliation via `--ack-factual-reconciled`. The initial greenfield baseline of `src/data/mirage-source.json` and its 15 tracked assets is bootstrapped once from committed objects at `515c09b9bd0213a6330f8d92640bbc1eed23ddcd` (`v3.5.1`), verified with `bun run check:sync`, and human-reviewed before the initial commit.
   - `src/assets/` is reserved exclusively for synchronization-owned files (no hand-authored assets live in `src/assets/`).
   - `bun run sync:mirage -- --source <local-mirage-checkout> [--derivatives-dir <external-dir>] [--ack-factual-reconciled]` enforces clean preconditions on **both** repositories and reads upstream data **exclusively from committed Git objects**:
     - Upstream checkout: verify `git -C <source> status --porcelain` is empty (exit non-zero on a dirty working tree) and capture `<commit>` via `git -C <source> rev-parse HEAD`. Read **all** upstream source bytes and entry types directly from `<commit>` via `git -C <source> cat-file -t <commit>:<path>` and `git -C <source> show <commit>:<path>` — never from working-tree filesystem reads, so ignored local files or working-tree filter transformations cannot spoof committed provenance.
     - Website repository: verify `git status --porcelain -- src/assets/ public/favicon.svg public/og-image.png src/data/mirage-source.json` is empty (exit non-zero if any synchronization-owned path has uncommitted changes, while leaving unrelated edits outside those paths untouched).
     - Validate and reconcile all **five** provenance keys together:
       - If any `factualDocs` committed-blob SHA-256 differs from `<commit>` (including edits within an unchanged heading), refuse to advance `upstream.commit` or `upstream.version` (exit non-zero) and print the exact changed doc paths until the maintainer reconciles website copy/commands (`clients.ts`, pages) and re-runs with `--ack-factual-reconciled`.
       - If any `verifiedOutboundPaths` entry is missing from `<commit>` (including when masked by an ignored local file) or its committed Git object type does not match `entry.type` (`blob` vs `tree`), exit non-zero and refuse to advance the baseline.
       - If any `generatedDerivatives` committed-source SHA-256 differs from `<commit>` (for example `docs/mirage-banner.png` or `docs/mirage.svg` changed), require `--derivatives-dir <external-dir>` (strictly outside the website repository) containing regenerated candidate files matching every changed derivative's basename (`mirage-banner.webp`, `mirage-banner.png`, `og-image.png`, `favicon.svg`). Validate each candidate in staging (regular file, `<= maxBytes`, valid format signature, and `1200x630` PNG header dimensions for `og-image.png`); automated checks verify structural format, dimensions, and byte limits, while visual fidelity to upstream artwork remains a human review responsibility. Without `--derivatives-dir` providing compliant candidate file(s) for every changed derivative source (or if any candidate fails validation), exit non-zero and refuse to advance the baseline.
     - Staging and recovery boundary: stage all updated `copiedAssets`, validated regenerated derivatives (copied from `--derivatives-dir` when required), and candidate `src/data/mirage-source.json` (with new `sourceSha256` from committed Git blobs and new `outputSha256`) in a temporary directory, verify every SHA-256 digest and `maxBytes` budget in staging, then replace the synchronization-owned files and write `src/data/mirage-source.json` last (multi-file replacement is staged rather than OS-atomic across files). If interrupted or partially written, `bun run check:sync` detects the mismatch; recover by restoring **only** synchronization-owned paths (`git checkout -- src/assets/ public/favicon.svg public/og-image.png src/data/mirage-source.json`; assumes no concurrent modification or staging of synchronization-owned paths during promotion), never `git checkout -- .`, preserving unrelated edits in the website repository. Production CI never fetches from GitHub at build time.

2. **Offline link and emitted-output validation (`scripts/check-site.ts`):**
   - Runs 100% offline against built `dist/` output (zero network calls).
   - Accepted `<a href="...">` categories are strictly:
     1. Internal root-relative route links (`/`, `/install`, `/workflows`, `/reference`, optionally with `#fragment`, explicitly **not** starting with `//`) resolving to an existing file in `dist/`, with every `#fragment` matching an existing `id="..."` on the target HTML page. Bare relative document links (such as `href="reference"`) are disallowed.
     2. In-page `#fragment` links matching an existing `id="..."` on the same page.
     3. External `https://` links in **only** these four exact forms:
        - `https://github.com/Acrazie/mirage`
        - `https://github.com/Acrazie/mirage-site`
        - `https://github.com/Acrazie/mirage/blob/main/<path>` (optional `#fragment` allowed but noted as not offline-verifiable) where `{ path: <path>, type: "blob" }` exists in `verifiedOutboundPaths`
        - `https://github.com/Acrazie/mirage/tree/main/<path>` (optional `#fragment` allowed but noted as not offline-verifiable) where `{ path: <path>, type: "tree" }` exists in `verifiedOutboundPaths`
     - Reject protocol-relative URLs (`//...`), `http://`, `javascript:`, bare relative document links, any other scheme, non-`main` Git refs (such as `blob/v3.5.1/...`), `blob`/`tree` type mismatches (such as `tree/main/LICENSE` or `blob/main/docs`), unverified subpaths, and unmatched URLs.
   - `<head>` metadata URLs are validated separately from navigation links using slashless canonical routes except root: `<link rel="canonical">` and `meta[property="og:url"]` must equal `SITE_URL + "/"` (for `/`), `SITE_URL + "/install"`, `SITE_URL + "/workflows"`, or `SITE_URL + "/reference"`, and `meta[property="og:image"]` must equal `SITE_URL + "/og-image.png"`.
   - Live HTTP reachability checks are explicitly excluded from offline `bun run check`.
   - Validates **emitted-output integrity in `dist/`**:
     - `dist/favicon.svg` and `dist/og-image.png` match their `public/` source SHA-256 byte-for-byte and satisfy their `maxBytes` budgets (`4,096 B` and `256,000 B`).
     - Astro emits `src/assets/mirage-banner.webp` and `src/assets/mirage-banner.png` verbatim (un-re-encoded static asset URLs, e.g., `?url` imports). **Both** emitted banner files exist in `dist/`, match their `src/assets/` source SHA-256 byte-for-byte, stay within budget (`<= 256,000 B` WebP, `<= 358,400 B` PNG), and are referenced by the opening `<picture>` on `/index.html`. The raw 4.4 MB `docs/mirage-banner.png` is absent from `dist/`.
     - Embedded/emitted SVGs in `dist/` may undergo Astro bundling/filename hashing or benign markup normalization, provided all 10 diagrams retain `<title>`, `<desc>`, and `aria-labelledby`, and `mirage.svg` retains `<title>`.

3. **Client identity & selector behavior (`src/data/clients.ts` + `ClientSwitcher.astro`):**
   - Route scope: `ClientSwitcher` (with complete server-rendered no-JS install, update, and verify commands and prefixes for all 4 clients) is mandatory on `/` and `/install`. `/workflows` and `/reference` show both command prefixes (`$mirage:` for Codex, `/mirage:` for Claude Code, Cursor, and Antigravity) inline without duplicating full install panels.
   - Discriminated union enforcing the client/prefix invariant at compile time: `type ClientRecord = ({ id: 'codex'; commandPrefix: '$mirage:' } | { id: 'claude-code' | 'cursor' | 'antigravity'; commandPrefix: '/mirage:' }) & { name: string; manifestPath: string; installCommands: string[]; updateCommands: string[]; verifyCommand: string; isolationStatus: string; notes: string }` (with closed `ClientId = ClientRecord['id']`), so invalid pairings such as `codex` with `/mirage:` fail TypeScript compilation.
   - **Deterministic selection precedence on page load:**
     1. Valid `?client=<id>` query parameter — wins and persists to `localStorage` under key `mirage.client` (inside `try/catch`).
     2. Valid `#<id>` fragment on `/install` matching one of the 4 client IDs.
     3. Valid stored `localStorage.getItem('mirage.client')` (inside `try/catch`; blocked or unavailable storage degrades silently with zero errors).
     4. Default `'codex'`.
   - Invalid `?client=` values (e.g., `?client=unknown`) are ignored without throwing and do NOT overwrite an existing valid `localStorage` entry; resolution continues through steps 2 → 3 → 4.
   - Manual client tab selection (click or keyboard) for client `C`:
     1. Attempts `localStorage.setItem('mirage.client', C)` inside `try/catch` (recording whether storage write succeeded).
     2. Updates the URL via `history.replaceState` inside `try/catch`: if `?client=...` is already present **or** `localStorage` write failed/was unavailable, sets `?client=<C>` (preserving unrelated query parameters); if on `/install` and the current fragment `#<id>` matches one of the four client IDs, updates it to `#<C>` (leaving non-client fragments such as `#troubleshooting` untouched).
   - On `/install`, when a `hashchange` event carries a fragment `<id>` matching one of the four client IDs: activates `<id>`, attempts `localStorage.setItem('mirage.client', <id>)` inside `try/catch`, and if `?client=...` is present in the query string, updates it to `?client=<id>` via `history.replaceState` inside `try/catch` so query and fragment never disagree on reload.
   - **Bounded reload persistence guarantee:** Reloading restores the manually selected or `hashchange`-selected client when **(a)** no competing higher-priority URL selector (`?client=` or client-matching `#<id>` on `/install`) remains un-reconciled (i.e., `history.replaceState` succeeded whenever a competing selector was present) **and (b)** either the selection is encoded in the URL via `history.replaceState` **or** the saved `localStorage('mirage.client')` value remains readable and unchanged on reload. Degraded cases: if `history.replaceState` is blocked while a competing `?client=` or client-matching `#<id>` remains in the URL (even when `localStorage` is writable), in-memory switching still works cleanly during the current view and reloading restores the unchanged URL selector per precedence; if `localStorage.setItem` succeeded with no URL selector and `localStorage.getItem` subsequently fails or throws on reload, selection falls back cleanly to `'codex'` with zero runtime error (reload persistence is not guaranteed in that case); if both `localStorage` and `history.replaceState` are blocked or unavailable, in-memory switching works during the current view and reload persistence is explicitly not guaranteed.
   - **No-JS contract:** Server-rendered HTML outputs all four clients' complete install, update, and verify commands and prefixes visibly in the DOM without `hidden` attributes until JS initializes interactive tab filtering.
   - **Copy-to-clipboard button:** Copies the exact active command string, updates visible text and `aria-live` feedback (`Copied`), resets after a short timeout, and shows an explicit manual-copy fallback status when `navigator.clipboard` is unavailable or rejected.

4. **Scripted walkthrough state machine (`src/data/walkthrough.ts` + `LifecycleWalkthrough.astro`):**
   - Discriminated union of permitted `(path, scenario)` states with exact 0-based `stepIndex` ranges and per-step mutation statuses:

| Permitted `(path, scenario)` | Valid `stepIndex` range & ordered steps | Mutation status for every reachable step | Failure toggle availability |
| --- | --- | --- | --- |
| `('read-only', 'normal')` | `0..1` (`0`: `Request`, `1`: `Investigation`) | `0..1`: `0 files modified` | `hash-drift` and `two-failures` disabled (unrepresentable) |
| `('spec-gated', 'normal')` | `0..5` (`0`: `Design & Hash`, `1`: `Fresh Read-Only Reviewer`, `2`: `Human Spec Approval`, `3`: `Separate Human Implementation Authorization & verify-spec/verify-consent`, `4`: `Scoped Edits & Local Checks`, `5`: `Fresh Verifier & Draft PR`) | `0..3`: `0 files modified`; `4..5`: `Authorized edits only` | Enabled |
| `('spec-gated', 'hash-drift')` | `0..3` (`0`: `Design & Hash`, `1`: `Fresh Read-Only Reviewer`, `2`: `Human Spec Approval`, `3`: `Separate Human Implementation Authorization & verify-spec/verify-consent mismatch (before any edit)`) | `0..2`: `0 files modified`; `3` (terminal halt): `Edits halted (0 files modified) — reopen and re-approve` | Enabled |
| `('spec-gated', 'two-failures')` | `0..4` (`0`: `Design & Hash`, `1`: `Fresh Read-Only Reviewer`, `2`: `Human Spec Approval`, `3`: `Separate Human Implementation Authorization & verify-spec/verify-consent`, `4`: `2 failed fix checks`) | `0..3`: `0 files modified`; `4` (terminal halt): `Authorized edits halted after 2 failed checks — premise re-evaluation stop, report findings to human` | Enabled |

   - **Transition and navigation invariants:**
     - Switching `path` (for example from `('spec-gated', 'hash-drift')` or step `5` to `'read-only'`) always resets `scenario` to `'normal'` and `stepIndex` to `0`.
     - Switching `scenario` within `'spec-gated'` (for example from `('spec-gated', 'normal')` at `stepIndex === 5` to `'hash-drift'`) always resets `stepIndex` to `0`.
     - `Previous` is disabled at `stepIndex === 0`; `Next` is disabled at the scenario's terminal `stepIndex` (no wrap-around or out-of-range advance).
   - Every step displays: step title, actor (`Main Agent`, `Reviewer (fresh read-only)`, `Human`, `Verifier (fresh)`), exact real command/artifact, filesystem mutation status, and a visible disclosure that the walkthrough is a scripted demonstration.

5. **Hosting and canonical URL contract:**
   - Astro builds static output to `dist/` with `trailingSlash: 'ignore'`.
   - Root-relative internal links (`/install`, `/workflows`, `/reference`) assume root-domain hosting (Cloudflare Pages). Migrating later to a repository subpath (such as GitHub Pages `/mirage-site/`) requires setting Astro `base`, routing internal links through a base-path helper, and updating `scripts/check-site.ts`'s root-relative route and canonical URL checks.
   - `SITE_URL` environment variable sets `site` in `astro.config.mjs` (defaulting to `https://mirage-site.pages.dev`) so attaching a custom domain requires only updating `SITE_URL` and Cloudflare DNS.
   - Cloudflare Pages matches CI's dependency-installation policy (pinning Bun `1.5.0` and running `bun install --frozen-lockfile --ignore-scripts`) and runs `bun run build` (output `dist`). Full validation (`bun run check`) runs in GitHub Actions CI; requiring CI checks to pass before merging PRs to `main` is a human-configured GitHub branch-protection setting. After each Cloudflare Pages production deploy, verify that live canonical, `og:url`, and `og:image` tags resolve to the deployed `SITE_URL`. Cloudflare Pages project creation and custom-domain DNS binding remain human-gated operational actions outside CI scripts.

## Visual direction and `design-taste-frontend` compliance

1. **Dark editorial palette and WCAG 2.1 AA contrast:**
   - Primary canvas `#141416`, deep inset surface `#0e0e10`, subtle hairline dividers `#414145` and `#2a2a2e`.
   - Verified ink contrast on `#141416`: primary ink `#f5f4f2` (`16.74:1`), secondary ink `#b5b4b8` (`8.92:1`), muted ink `#858488` (`4.95:1`), vermilion accent `#ff623f` (`6.19:1`) / `#ff542c` (`5.74:1`).
   - Primary CTA buttons with vermilion fill (`#ff542c` or `#ff623f`) must use dark ink `#141416` (`>= 5.74:1`) — never light ink `#f5f4f2` (`2.91:1` on `#ff542c`, `2.70:1` on `#ff623f`; both fail WCAG AA).
   - Required WCAG 2.1 AA floors: normal text `>= 4.5:1`; large text and non-text UI focus/control boundaries `>= 3.0:1`.
2. **Typography and prohibited visual patterns:**
   - Self-hosted `Public Sans` (regular, medium, semibold, bold) and one self-hosted monospace font (`JetBrains Mono` or `IBM Plex Mono`) with `OFL.txt` retained in `public/fonts/`. Zero external font CDN requests (`fonts.googleapis.com`, etc.).
   - Open editorial layouts relying on typographic hierarchy, negative space, alignment, and subtle rules.
   - Prohibited patterns:
     - Light-mode theme or theme-toggle control.
     - Outlined marketing card grids: border-wrapped sibling boxes representing features, workflow steps, or public entries regardless of column count (including 3-column feature grids and 5-entry ledgers; editorial lists use open typography and horizontal hairline dividers only).
     - `01`/`02` section index prefixes.
     - Uppercase monospace eyebrow or pill badges.
     - Accent italics.
     - CSS glow halos (`box-shadow`/`drop-shadow` colored halos) or purple gradients.
     - Repeated display brand headings: each page has exactly one `<h1>`, and the standalone `"Mirage"` wordmark renders at display size (`>= 32px` computed `font-size`) at most once per page (header/footer brand links remain `<= 20px`).
3. **Home page (`/`) section architecture (8 distinct sections, excluding nav and footer):**
   1. **Opening (Hero):** Full-width dark composition featuring the reflected twin-arches banner derivative, concise `Mirage` heading, one plain-English paragraph (`<= 45 words`) explaining the offer (spec-gated workflow plugin for Codex, Claude Code, Cursor, and Antigravity), and one primary action (`Install Mirage` → `/install`, plus secondary quiet link to `Acrazie/mirage` on GitHub).
   2. **First scroll — Read-only vs. Spec-gated boundary:** Explains the core contract on first scroll with `first-task.svg`.
   3. **Interactive client install & command switcher:** Working client selector (`Codex`, `Claude Code`, `Cursor`, `Antigravity`) showing exact install command, entry prefix (`$mirage:` vs `/mirage:`), first read-only check, and copy button.
   4. **Interactive scripted lifecycle walkthrough:** Clearly labeled scripted demonstration stepping through permitted `(path, scenario)` states including `hash-drift` and `two-failures`.
   5. **Midway scale change — The five public entries:** Open editorial ledger (no card grid) detailing `mode`, `shape`, `setup`, `retro`, and `help` with each entry's boundary and exact invocation.
   6. **Architecture & zero-dependency tooling:** Integrates `overview.svg` and concise factual breakdown of the single-source plugin (30 functional files, 4 native manifests, 8 procedures, 10 references, 2 independent roles, 4 Native TypeScript tools).
   7. **Honest host limits & human authority:** Transparent disclosure of the 3-channel `Reviewer` isolation reality per client (including `Unverified` states and Antigravity's policy-only status) and human authority over Ready-for-review and merge.
   8. **Next step (Closing action):** Direct paths to `/install`, `/workflows`, `/reference`, and `https://github.com/Acrazie/mirage` (MIT license).
4. **SVG accessibility, keyboard model, and reduced motion:**
   - All 11 copied SVGs preserve `<title>`, `<desc>`, and `aria-labelledby` (where present in upstream source; specifically all 10 diagrams carry `<title>`, `<desc>`, and `aria-labelledby`, and `mirage.svg` carries `<title>`).
   - `ClientSwitcher` implements an ARIA tablist (`role="tablist"` / `role="tab"` / `role="tabpanel"`) with roving `tabindex`: exactly one sequential `Tab` stop per tablist (active tab `tabindex="0"`, inactive tabs `tabindex="-1"`). `Tab` exits directly to the next interactive control (the active panel's Copy button). `ArrowRight` moves focus to the next tab (wrapping last → first) with automatic activation and keeps focus on the newly active tab; `ArrowLeft` moves focus to the previous tab (wrapping first → last) with automatic activation; `Home` jumps to `Codex` and activates; `End` jumps to `Antigravity` and activates.
   - Header links, mobile menu toggle, copy buttons, and walkthrough controls are reachable via `Tab`/`Shift+Tab` with visible `:focus-visible` indicator (`>= 3.0:1`); `Escape` closes the open mobile menu and restores focus to the menu toggle button.
   - Respect `prefers-reduced-motion: reduce` (instant state transitions, no decorative animation).

## Alternatives considered

1. **Full 9-guide synced documentation portal (`/docs/*`) instead of 4 curated pages:** Rejected for v1 because rewriting relative repo links (`../mirage/roles/verifier.md`, `tests/scenarios.md`) and mirroring internal contributor/CI docs couples the website to internal repo churn. Astro allows adding `/docs/*` later without refactoring.
2. **Vite vanilla MPA instead of Astro:** Rejected because maintaining shared layouts, head/OG metadata, and future Markdown pages across 4+ routes adds boilerplate with no performance benefit over Astro's zero-JS static HTML output.
3. **GitHub Pages instead of Cloudflare Pages:** Rejected as primary target because Cloudflare Pages provides native per-PR preview deployments and root-path routing without repository-subpath hacks. Moving later to GitHub Pages subpath hosting remains possible by setting Astro `base` and routing internal links through a base helper.
4. **Live cross-repo automation on every Mirage release:** Rejected (YAGNI for v1) to avoid cross-repo PAT/App secrets and fragile CI coupling; explicit local `sync:mirage` (with `--ack-factual-reconciled` gate) + offline `check:sync` gives deterministic builds and auditable PR diffs.

## Risks and rollback

| Risk | Mitigation |
| --- | --- |
| Silent factual drift between `Acrazie/mirage` and `Acrazie/mirage-site` | Pin full-file SHA-256 digests of all 7 `factualDocs` plus `copiedAssets`, `generatedDerivatives`, and `verifiedOutboundPaths` in `src/data/mirage-source.json`; `sync:mirage` refuses to advance `upstream.commit` on any factual doc change until `--ack-factual-reconciled` is passed. |
| Overstated claims about client isolation or scripted demo | Keep verbatim 3-channel isolation status table on `/` and `/reference`; visibly label the walkthrough as a scripted simulation; verify all commands against `Acrazie/mirage` `v3.5.1`. |
| Shipping a 4.4 MB hero PNG or broken dark SVG scaling on mobile | Enforce single byte-budget table in `mirage-source.json` and `scripts/check-site.ts`; visually verify `1440x900`, `880x900`, and `390x844` captures with `design-taste-frontend` `look.mjs --full`. |
| Vendor lock-in or subpath issues when changing hosts | Keep output pure static HTML (`dist/`) with zero Cloudflare-only runtime APIs; document `base` and internal link helper requirements if migrating to subpath hosting. |
| Outbound links target mutable `main` while verified at a pinned commit | Accepted residual risk to keep builds offline; `sync:mirage` re-verifies all `verifiedOutboundPaths` against the local checkout on every sync. |

**Rollback:**
- *Subsequent releases:* Revert the offending commit on `Acrazie/mirage-site` or roll back to the previous deployment in Cloudflare Pages. After a dashboard rollback, revert the offending commit on `main` before the next push so automatic deployments do not re-publish the rolled-back release. Zero impact on `Acrazie/mirage`.
- *Initial release (no prior deployment):* Disable or delete the Cloudflare Pages project to take the site offline cleanly.
- *Custom domain / DNS:* Reverting a deployment does not reverse DNS changes; revert or remove the DNS record manually and account for DNS TTL propagation separately.

## Acceptance criteria

- **AC-01 (Repository baseline, CI & deterministic offline build):** `Acrazie/mirage-site` contains MIT `LICENSE`, `AGENTS.md`, `.mirage/config.toml`, `bun.lock`, `docs/specs/2027/01/2027-01-01-mirage-website.md`, Bun/Astro configuration, and `.github/workflows/ci.yml` configured to install via `bun install --frozen-lockfile --ignore-scripts` and run `bun run check`. Once dependencies are installed via `bun install --frozen-lockfile --ignore-scripts`, `bun run check` (typecheck + `check:sync` + Astro static build + `check:site`) exits `0` completely offline with zero network calls.
  - *Counterexample:* `bun run check` initiates any network request with dependencies already installed, `bun.lock` is missing, or `.github/workflows/ci.yml` omits `bun run check`.
- **AC-02 (Four-page coverage & offline link contract):** `dist/` contains `/index.html`, `/install/index.html`, `/workflows/index.html`, and `/reference/index.html`. `/` contains all 8 named content sections (Opening Hero, Read-only vs. Spec-gated boundary, Interactive Client Switcher, Scripted Lifecycle Walkthrough, Five Public Entries ledger, Architecture & Tooling, Honest Host Limits & Human Authority, Next Step — excluding nav, dividers, notes, credits, dialogs, and footer). Three-second comprehension and plain B2 English are editorial review goals paired with measurable proxies (above-the-fold opening at `1440x900` and `390x844` per AC-08 + `<= 45 words` offer paragraph). `/workflows` covers all 7 workflow subjects (`Investigation`, `Shape`, `Design`, `Build & Debug`, `Verification`, `Multiple PRs`, `Catch Up`). `/install` includes a troubleshooting section covering duplicate providers, `setup` diagnostics, and `shape`. `/reference` includes the 5-entry public table, core boundaries, portable `setup` Lot C guardrails, the 3-channel `Reviewer` isolation matrix, and outbound links to `docs/07-contributing.md`, `docs/08-verification.md`, and `CHANGELOG.md`. `scripts/check-site.ts` confirms offline that every internal link is root-relative (`/`, `/install`, `/workflows`, `/reference`, optionally with `#fragment`, never `//...`) or an in-page `#fragment` resolving in `dist/` (no bare relative document links), every `<head>` `canonical` and `og:url` matches the slashless route URL (`SITE_URL + "/"` for `/`, `SITE_URL + "/install"`, `SITE_URL + "/workflows"`, `SITE_URL + "/reference"`), `og:image` matches `SITE_URL + "/og-image.png"`, and every external `<a href="...">` matches one of the four allowed `https://` GitHub forms (`Acrazie/mirage` root, `Acrazie/mirage-site` root, `Acrazie/mirage/blob/main/<path>` matching `type: "blob"`, or `Acrazie/mirage/tree/main/<path>` matching `type: "tree"` in `verifiedOutboundPaths`).
  - *Counterexample:* Any internal anchor (such as `/install#antigravity`) is missing, a bare relative link (`href="reference"`), protocol-relative link (`//example.com/x`), or `http://` link appears, an external link uses an unallowlisted ref or path such as `https://github.com/Acrazie/mirage/blob/v3.5.1/nonexistent.md`, a `blob`/`tree` mismatch appears (such as `tree/main/LICENSE` or `blob/main/docs`), `og:url` points to the wrong route path or trailing-slash variant, `/` omits any of the 8 named sections, `/workflows` omits one of the 7 subjects, or `/reference` omits the 3-channel isolation matrix or one of the three GitHub links.
- **AC-03 (Mirage dark visual identity, WCAG contrast & prohibited patterns):** All pages use `#141416`, `#0e0e10`, `#f5f4f2`, `#b5b4b8`, `#858488`, `#414145`/`#2a2a2e`, and vermilion `#ff542c`/`#ff623f`, with dark ink `#141416` on vermilion buttons (`>= 5.74:1`), normal text contrast `>= 4.5:1`, and large text/UI focus boundaries `>= 3.0:1`. Fonts (`Public Sans` + monospace) are self-hosted with `OFL.txt` present in `public/fonts/` and zero external font CDN requests. Each page has **exactly one** `<h1>` (rejecting zero or multiple), header/footer brand links are `<= 20px` computed `font-size`, and the standalone `"Mirage"` brand wordmark renders at display size (`>= 32px`) at most once per page. None of the other prohibited patterns appear: light-mode toggle; outlined marketing card grids of any column count; `01`/`02` section prefixes; uppercase monospace eyebrow/pill badges; accent italics; CSS glow halos; or purple gradients.
  - *Counterexample:* Any single violation fails independently — e.g., a vermilion CTA button uses `#f5f4f2` ink (`2.91:1` on `#ff542c`, `2.70:1` on `#ff623f`), a page requests `fonts.googleapis.com`, muted text falls below `4.5:1`, an unnumbered 5-entry list renders as outlined sibling cards, a page has zero `<h1>` elements or a `28px` header brand link, a footer renders a second `>= 32px` `"Mirage"` wordmark, or `01`/`02` prefixes appear.
- **AC-04 (Exhaustive asset integrity & single byte budget):** Responsibilities are split cleanly: (a) `bun run check:sync` validates source-tree integrity offline — exact SHA-256 of all 11 `copiedAssets` SVGs and all 4 `generatedDerivatives` against `src/data/mirage-source.json`, plus `maxBytes` strictly for the 4 `generatedDerivatives` (`mirage-banner.webp <= 256,000 B`, `mirage-banner.png <= 358,400 B`, `og-image.png 1200x630 <= 256,000 B`, `favicon.svg <= 4,096 B`); (b) `scripts/check-site.ts` validates emitted output in `dist/` — `dist/favicon.svg` and `dist/og-image.png` match their `public/` source SHA-256 byte-for-byte and stay within `maxBytes`, **both** emitted banner formats (`mirage-banner.webp <= 256,000 B` and fallback `mirage-banner.png <= 358,400 B`, emitted verbatim via un-re-encoded static asset URLs) exist in `dist/`, match their `src/assets/` source SHA-256 byte-for-byte, and are referenced by the opening `<picture>` on `/index.html`, the raw 4.4 MB `docs/mirage-banner.png` is absent from `dist/`, and all 10 diagrams retain `<title>`, `<desc>`, and `aria-labelledby` (and `mirage.svg` retains `<title>`), permitting Astro bundling or benign SVG markup normalization.
  - *Counterexample:* `mirage-banner.png` exceeds `358,400` bytes (e.g., 400 KB), `check:sync` accepts a 1-byte corrupted tracked source file without rejecting the digest mismatch, `dist/index.html` omits either the WebP or PNG fallback banner derivative, an emitted banner file differs from its `src/assets/` source SHA-256, `dist/favicon.svg` differs from `public/favicon.svg`, the raw 4.4 MB banner appears in `dist/`, or any diagram SVG in `dist/` loses `<title>`/`<desc>`/`aria-labelledby`.
- **AC-05 (Global Client Selector precedence, persistence, copy & no-JS contract):** `ClientSwitcher` (with complete server-rendered no-JS commands and prefixes for all 4 clients) is present on `/` and `/install`; `/workflows` and `/reference` show both prefixes inline. `src/data/clients.ts` uses a discriminated union enforcing `codex` → `'$mirage:'` and other three → `'/mirage:'` at compile time. Selection follows exact precedence `?client=<id>` → `#<id>` (on `/install`) → `localStorage('mirage.client')` → `'codex'`. Invalid `?client=` values are ignored without error and do not overwrite valid stored preference. Blocked `localStorage` or `history.replaceState` fails silently without runtime error. On manual selection of client `C`, `ClientSwitcher` attempts `localStorage.setItem('mirage.client', C)` (`try/catch`) and uses `history.replaceState` (`try/catch`) to set `?client=<C>` whenever `?client=` is present or `localStorage` failed/was unavailable, and to update any client-matching `#<id>` fragment on `/install` (leaving unrelated query params and non-client fragments untouched). On `/install`, a client-matching `hashchange` activates that client, persists to `localStorage` (`try/catch`), and updates any competing `?client=` param via `history.replaceState` (`try/catch`). Reload persistence is guaranteed when no competing higher-priority URL selector remains un-reconciled **and** either the selection is encoded in the URL via `history.replaceState` **or** the saved `localStorage('mirage.client')` value remains readable and unchanged on reload; if `history.replaceState` is blocked while a competing `?client=` or client-matching `#<id>` remains, the unchanged URL selector wins on reload by precedence while in-memory switching works cleanly during the current view. If `localStorage.setItem` succeeded with no URL selector and `localStorage.getItem` subsequently fails or throws on reload, selection falls back cleanly to `'codex'` with zero runtime error and reload persistence is not guaranteed. If both APIs are blocked, in-memory switching works and reload persistence is not guaranteed. Copy buttons copy the exact active command with visible `aria-live` feedback (or explicit manual-copy fallback if `navigator.clipboard` is unavailable or rejected).
  - *Counterexample:* Stored `cursor` overrides `?client=codex`, `?client=invalid` overwrites stored `antigravity` or throws, `clients.ts` compiles with `codex` paired with `/mirage:`, opening `/install` with blocked storage and working `history.replaceState`, selecting `Cursor`, and reloading reverts to `Codex`, opening `/install?client=codex`, navigating to `#cursor` via `hashchange` with working `history.replaceState`, and reloading reverts to `Codex`, opening `/install?client=codex` with writable storage and blocked `history.replaceState` throws or fails to switch in memory to `Cursor`, `localStorage.setItem` succeeds with no URL selector, `localStorage.getItem` subsequently throws on reload, and the page throws an unhandled error instead of falling back cleanly to `'codex'`, disabling JS on `/` or `/install` hides clients, or clicking Copy fails silently without feedback.
- **AC-06 (Scripted Lifecycle Walkthrough honesty & state invariants):** The walkthrough on `/` is visibly labeled as a scripted demonstration and enforces the exact State Transition & Gate Ordering table: `('read-only', 'normal')` (`stepIndex` `0..1`) keeps `0 files modified` with failure toggles disabled; `('spec-gated', 'normal')` (`stepIndex` `0..5`) shows `0 files modified` on `0..3` and `Authorized edits only` on `4..5`; `hash-drift` (`0..3`) halts at `3` (`Separate Human Implementation Authorization & verify-spec/verify-consent mismatch (before any edit)`) with `0 files modified`; `two-failures` (`0..4`) halts at `4` for premise re-evaluation. Switching `path` always resets `scenario` to `'normal'` and `stepIndex` to `0`. Switching `scenario` within `'spec-gated'` always resets `stepIndex` to `0`. `Previous` is disabled at `0` and `Next` is disabled at each scenario's terminal `stepIndex`. Respects `prefers-reduced-motion: reduce`.
  - *Counterexample:* Switching from `('spec-gated', 'normal')` at `stepIndex === 5` to `'hash-drift'` leaves `stepIndex > 3` or shows an invalid step instead of resetting to `0`; switching from `('spec-gated', 'hash-drift')` to `'read-only'` retains a failure flag or authorized-edit indicator; `spec-gated` allows edits before step `4`; or copy implies live LLM execution.
- **AC-07 (Factual provenance gate, committed Git authority & safe recovery):** `src/data/mirage-source.json` records all five provenance keys pinned to commit `515c09b9bd0213a6330f8d92640bbc1eed23ddcd` (`v3.5.1`). `src/assets/` is reserved exclusively for synchronization-owned files. Upstream bytes and `blob`/`tree` types are read exclusively from committed Git objects (`git cat-file -t` / `git show` at `HEAD`). Negative rejection checks: running `sync:mirage` exits non-zero and refuses to advance `upstream.commit`/`upstream.version` against (a) a dirty upstream checkout (`git status --porcelain` non-empty), (b) dirty synchronization-owned paths in the website repository, (c) a clean upstream checkout with any changed `factualDocs` blob **without** `--ack-factual-reconciled`, (d) a missing committed `verifiedOutboundPaths` entry (even if masked by an ignored local file) or a `blob`/`tree` type mismatch, or (e) a changed derivative committed `sourceSha256` **without** `--derivatives-dir <external-dir>` providing compliant regenerated candidate file(s) (`<= maxBytes`, valid format signature, `1200x630` PNG for `og-image.png`). Positive controls (each conditional on **all other validation gates passing**): (1) a factual-only change on a clean checkout invoked **with** `--ack-factual-reconciled` exits `0` and updates pinned metadata; (2) a derivative-only change on a clean website repo invoked **with** `--derivatives-dir <external-dir>` containing compliant candidate files exits `0`, promotes staged files, and updates `sourceSha256`/`outputSha256`; (3) a **combined** change modifying both a `factualDocs` file and a derivative source exits non-zero when only `--ack-factual-reconciled` **or** only `--derivatives-dir` is supplied, and exits `0` (updating all five provenance keys) only when **both** are supplied alongside all other passing checks. Interrupted-promotion recovery fixture (one copied SVG replaced while `src/data/mirage-source.json` still holds the previous digest, plus an unrelated unstaged edit in `README.md`): (1) offline `bun run check:sync` exits non-zero on the inconsistent intermediate state; (2) scoped recovery (`git checkout -- src/assets/ public/favicon.svg public/og-image.png src/data/mirage-source.json`) restores every synchronization-owned file to its previous committed content; (3) offline `bun run check:sync` subsequently exits `0`; and (4) the unrelated edit in `README.md` remains intact. Every install/update command, skill name, tool name, and 3-channel `Reviewer` isolation row (including Antigravity's policy-only non-kernel-enforced status and Cursor/Codex/Claude Code `Unverified` live-session limits) matches the pinned upstream commit.
  - *Counterexample:* An ignored local file in a clean upstream checkout masks a missing committed outbound path and lets `sync:mirage` exit `0`, dirty sync-owned website files are overwritten, a combined factual-and-derivative change exits `0` when only one of `--ack-factual-reconciled` or `--derivatives-dir` is supplied, interrupted-promotion recovery leaves `bun run check:sync` failing or discards the unrelated edit in `README.md`, a changed install command under an unchanged heading **without** `--ack-factual-reconciled` or a modified `docs/mirage-banner.png` **without** `--derivatives-dir` compliant candidates advances `upstream.commit` with exit code `0`, or the site claims Antigravity enforces kernel read-only sandboxing.
- **AC-08 (Responsive browser, opening-hierarchy & keyboard verification):** Built `dist/` is inspected in local headless Chromium via `design-taste-frontend` `look.mjs --full` at all three mandatory viewports (`1440x900`, `880x900`, `390x844`). At `1440x900` and `390x844`, the opening displays the `Mirage` heading, offer paragraph (`<= 45 words`), and `Install Mirage` CTA above the fold without scrolling. Across all 4 routes and 3 viewports: `scrollWidth <= clientWidth` (zero horizontal overflow) and zero clipped SVG labels. Keyboard check confirms `:focus-visible` indicator (`>= 3.0:1`), roving `tabindex` on `ClientSwitcher` (exactly one sequential `Tab` stop for the active tab, inactive tabs `tabindex="-1"`, `ArrowRight`/`ArrowLeft` wrapping with automatic activation and retained focus, `Home`/`End` jumping to `Codex`/`Antigravity`, `Tab` moving to the active panel's Copy button), `Tab`/`Shift+Tab` reachability across header links, mobile menu toggle, copy buttons, and walkthrough controls, and `Escape` closing the mobile menu with focus restored to its toggle. If local headless Chromium cannot run, AC-08 is `Unverified` and blocks acceptance. Cross-browser checks (Safari/Firefox) may be reported `Unverified` without blocking once Chromium passes.
  - *Counterexample:* Horizontal scrolling occurs at `390x844`, SVG labels clip at `390x844` or `880x900`, opening CTA sits below the fold at `1440x900`, inactive tabs hold `tabindex="0"` creating four sequential `Tab` stops, pressing `ArrowRight` on `Antigravity` fails to wrap and activate `Codex` with focus, keyboard focus is lost when closing the mobile menu with `Escape`, or AC-08 is marked passed without executing local Chromium.
- **AC-09 (Cloudflare Pages readiness without hidden side effects):** Pre-deployment acceptance requires repository readiness: `bun run build` outputs pure static HTML to `dist/` with configurable `SITE_URL` (default `https://mirage-site.pages.dev`), zero committed Cloudflare credentials, and documented Cloudflare Pages settings pinning Bun `1.5.0`, `bun install --frozen-lockfile --ignore-scripts`, `bun run build`, and output `dist`, plus a documented post-deploy verification checklist confirming live canonical/`og:url`/`og:image` match the deployed `SITE_URL` (noting GitHub Actions `bun run check` merge gating is a human-configured branch-protection rule). Live project provisioning, custom-domain DNS setup, and post-deploy verification execute once human provisioning occurs.
  - *Counterexample:* Changing `SITE_URL` leaves canonical URLs hardcoded to a different domain, documented Cloudflare Pages settings omit Bun `1.5.0` or `--frozen-lockfile --ignore-scripts`, the post-deploy verification checklist is missing, or CI requires Cloudflare API tokens to succeed.

## Review status

Ready for approval (0 blockers) — independent read-only review completed on `lot-8`.

- **Verdict:** `Ready for approval (0 blockers)` (approval and implementation authorization still pending).
- **Lot ID:** `lot-8` (progression: `lot-1` 5 → `lot-2` 5 → `lot-3` 3 → `lot-4` 3 → `lot-5` 2 → `lot-6` 2 → `lot-7` 1 → `lot-8` 0 blockers).
- **Isolation:** `codex exec --sandbox read-only --ignore-user-config --ignore-rules --ephemeral --skip-git-repo-check --no-subagents` (fresh session `01a2d224-e98f-75b0-9e8f-590046a3fc63` against immutable `0o444` batch `/private/tmp/mirage-site-review-lot-8-20270101174553`; `verify-batch` returned `ok: true, errors: []`).
- **Entry coverage:** `docs/specs/2027/01/2027-01-01-mirage-website.md` (`READ_FULL`), `package.json` (`ABSENT_VERIFIED`), `astro.config.mjs` (`ABSENT_VERIFIED`), `src/data/mirage-source.json` (`ABSENT_VERIFIED`).
- **Non-blocking notes (`lot-8`):**
  - `N1`: Clarify during implementation whether initial `/install#<id>` resolution persists to `localStorage`.
  - `N2`: Ensure `check-site.ts` verifies `aria-labelledby` IDs resolve in emitted SVGs.
  - `N3`: Treat keyboard reachability as applying to enabled walkthrough controls (disabled controls at terminal steps remain non-interactive).
- **Review limits:** Cross-repository upstream references to `Acrazie/mirage` and prior review reports were external to the frozen batch; greenfield implementation, build, browser, deployment, and recovery execution remain unverified until implemented.
- Body SHA-256: `9f944d6e4a154ab5c01386ec2349412e73144d3ae53864d926b44082647089e3`
- Manifest SHA-256: `6c83c6c2593f6b156f018425e26900d1b28f27051c55847573cca14c77decfcb`

```text
docs/specs/2027/01/2027-01-01-mirage-website.md body 9f944d6e4a154ab5c01386ec2349412e73144d3ae53864d926b44082647089e3
package.json initial absent
astro.config.mjs initial absent
src/data/mirage-source.json initial absent
```
