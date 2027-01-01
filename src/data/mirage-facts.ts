export const DEFAULT_SITE_URL = 'https://mirage.acrazie.dev';

export function normalizeSiteUrl(site?: URL | string | null): string {
  const raw = site ? site.toString() : DEFAULT_SITE_URL;
  return raw.replace(/\/+$/, '');
}

export interface PublicEntryRecord {
  name: 'mode' | 'shape' | 'setup' | 'retro' | 'help';
  purpose: string;
  boundary: string;
}

export const PUBLIC_ENTRIES: readonly PublicEntryRecord[] = [
  {
    name: 'mode',
    purpose: 'Understand code, design and plan changes, implement approved work, debug, verify, and deliver PRs using internal procedures and references.',
    boundary: 'Read-only for consultations; spec-gated and human-authorized for changes; no workers or autonomous loops.',
  },
  {
    name: 'shape',
    purpose: 'Shape large or complex designs via a two-stage hybrid interview, domain terminology checks, direct spec drafting, and one fresh read-only Reviewer pass.',
    boundary: 'Read-only during interviews; preview-gated docs/domain.md before hashing; never edits product code or implies consent.',
  },
  {
    name: 'setup',
    purpose: 'Audit and configure a single Git repository (.mirage/config.toml, AGENTS.md, PR template, verify-* skill, DX hooks, optional GitHub forge rules).',
    boundary: 'Read-only by default; exact preview approval before writes; stops at local edits without auto-committing.',
  },
  {
    name: 'retro',
    purpose: 'Harvest recurring friction signals in a single repository and propose Inverse Pyramid hardening diffs.',
    boundary: 'Read-only harvesting by default; updates .mirage/state.json only with --update-state; explicit approval before edits.',
  },
  {
    name: 'help',
    purpose: 'Explain commands, invocation syntax, and host limits offline.',
    boundary: 'Strictly read-only, offline, never executes tasks.',
  },
] as const;

export const INTERNAL_PROCEDURES = [
  'catch-up.md',
  'debugging.md',
  'delivery.md',
  'design.md',
  'development.md',
  'investigation.md',
  'planning.md',
  'verification.md',
] as const;

export const ON_DEMAND_REFERENCES = [
  'architecture.md',
  'diagnostics.md',
  'engineering.md',
  'performance.md',
  'plugin-maintenance.md',
  'project-verification.md',
  'prototyping.md',
  'pull-request-template.md',
  'visual-verification.md',
  'writing.md',
] as const;

export const INDEPENDENT_ROLES = [
  { name: 'Reviewer', path: 'roles/reviewer.md', summary: 'Fresh, strictly read-only design review against immutable frozen batch inputs.' },
  { name: 'Verifier', path: 'roles/verifier.md', summary: 'Fresh verification of implemented changes and integrated results against acceptance criteria.' },
] as const;

export const NATIVE_TS_TOOLS = [
  'spec-integrity.mts',
  'watch-pr.mts',
  'mirage-config.mts',
  'retro-signals.mts',
] as const;

export const SHARED_INTERNAL_TOOL = '_confined.mts';

export const ARCHITECTURE_FIGURES = [
  { value: '30', label: 'Functional plugin files' },
  { value: '4', label: 'Native client manifests' },
  { value: '8', label: 'Internal procedures' },
  { value: '4', label: 'Native TS tools' },
] as const;

export interface LabeledItem {
  label: string;
  detail: string;
}

export const CORE_BOUNDARIES: readonly LabeledItem[] = [
  {
    label: 'Explicit invocation',
    detail: 'Mirage commands only run when explicitly invoked.',
  },
  {
    label: 'Read-only by default',
    detail: 'help and consultations in mode never write files; shape stays read-only during interviews; setup and retro stay read-only unless writes are explicitly requested and approved.',
  },
  {
    label: 'Single-repository scope',
    detail: 'setup and retro target one confirmed Git repository per invocation using the two-block decision-interview format.',
  },
  {
    label: 'Independent checks',
    detail: 'Required design review (Reviewer) and verification (Verifier) run in fresh sessions distinct from the implementation author.',
  },
  {
    label: 'Human authority',
    detail: 'Scope, spec approval, implementation authorization, Ready-for-review transitions, and merges remain strictly human decisions.',
  },
  {
    label: 'Forge scope and degraded mode',
    detail: 'watch-pr.mts targets GitHub.com via read-only gh without modifying auth. When [forge].provider is gitlab or none (or inferred as GitLab), inspect defaults templates to .gitlab/merge_request_templates/Default.md, retro-signals.mts marks ci-failures unsupported while keeping local sources active, and delivery skips gh/glab mutations.',
  },
] as const;

export const LOT_C_GUARDRAILS: readonly LabeledItem[] = [
  {
    label: 'Commit-message validation',
    detail: 'commit-msg hook or linter checking repository commit conventions.',
  },
  {
    label: 'Verification gate',
    detail: 'pre-push or pre-commit check running [verification].check.',
  },
  {
    label: 'Protected-branch push guard',
    detail: 'pre-push check blocking direct pushes to [git].default_branch.',
  },
  {
    label: 'State-file staging guard',
    detail: 'pre-commit check rejecting accidental staging of .mirage/state.json.',
  },
] as const;

export const RETIRED_WORKFLOWS = [
  'swarm',
  'arena',
  'interrogate',
  'figure-it-out',
  'autonomous-run',
  'autopilot-full',
  'autopilot-stack',
  '/loop',
  'show-me-your-work',
  'statechart',
  'Origin CLI',
  'multi-model panels',
  'overnight unattended runs',
] as const;

export const INDEXABLE_ROUTES = ['/', '/install', '/workflows', '/reference', '/agents'] as const;
