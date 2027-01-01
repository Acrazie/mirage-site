import type { APIRoute } from 'astro';
import mirageSource from '../data/mirage-source.json';
import { normalizeSiteUrl } from '../data/mirage-facts';

export const GET: APIRoute = ({ site }) => {
  const siteUrl = normalizeSiteUrl(site);
  const { repository, version, commit } = mirageSource.upstream;

  const lines = [
    '# Mirage',
    '',
    '> Single-source, spec-gated workflow plugin for Codex, Claude Code, Cursor, and Antigravity. Read-only requests leave files untouched; every change waits for a hashed specification, independent review, and explicit human approval.',
    '',
    `Upstream: ${repository} v${version} (${commit})`,
    '',
    '## Agent documentation',
    '',
    `- [Full technical manual](${siteUrl}/llms-full.txt): Self-contained plain-Markdown reference covering all clients, entries, procedures, references, tools, guardrails, retired workflows, and host isolation limits.`,
    `- [Agents guide](${siteUrl}/agents): Human-facing guide with copyable URLs for llms.txt and llms-full.txt.`,
    '',
    '## Site pages',
    '',
    `- [Home](${siteUrl}/): Concise visual overview, client selector, and scripted lifecycle walkthrough.`,
    `- [Install](${siteUrl}/install): Installation, update, verification, and troubleshooting for Codex, Claude Code, Cursor, and Antigravity.`,
    `- [Workflows](${siteUrl}/workflows): Seven documented Mirage workflow subjects from Investigation to Catch Up.`,
    `- [Reference](${siteUrl}/reference): Public entries, core boundaries, setup Lot C guardrails, and verbatim 3-channel Reviewer isolation matrix.`,
    '',
    '## Canonical upstream guides',
    '',
    '- [Acrazie/mirage repository](https://github.com/Acrazie/mirage): Plugin source repository.',
    '- [Contributing guide](https://github.com/Acrazie/mirage/blob/main/docs/07-contributing.md): Repository layout, Bun 1.5.0, Dagger CI, hooks, git-cliff, and Renovate.',
    '- [Verification guide](https://github.com/Acrazie/mirage/blob/main/docs/08-verification.md): Local checks, CI suites, tool verification, and scenario checklists.',
    '- [Changelog](https://github.com/Acrazie/mirage/blob/main/CHANGELOG.md): Release history and version notes.',
    '- [MIT License](https://github.com/Acrazie/mirage/blob/main/LICENSE): Licensing terms.',
    '',
  ];

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
