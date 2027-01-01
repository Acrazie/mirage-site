import type { APIRoute } from 'astro';
import { CLIENTS } from '../data/clients';
import mirageSource from '../data/mirage-source.json';
import {
  CORE_BOUNDARIES,
  INDEPENDENT_ROLES,
  INTERNAL_PROCEDURES,
  LOT_C_GUARDRAILS,
  NATIVE_TS_TOOLS,
  ON_DEMAND_REFERENCES,
  PUBLIC_ENTRIES,
  RETIRED_WORKFLOWS,
  SHARED_INTERNAL_TOOL,
  normalizeSiteUrl,
} from '../data/mirage-facts';

export const GET: APIRoute = ({ site }) => {
  const siteUrl = normalizeSiteUrl(site);
  const { repository, version, commit } = mirageSource.upstream;

  const clientSections = CLIENTS.map((client) => {
    const installCmds = client.installCommands.join(' ; ');
    const updateCmds = client.updateCommands.join(' ; ');
    return [
      `### ${client.name}`,
      '',
      `- Command prefix: ${client.commandPrefix}`,
      `- Manifest path: ${client.manifestPath}`,
      `- Install steps: ${client.installSteps}`,
      `- Install commands: ${installCmds}`,
      `- Update steps: ${client.updateSteps}`,
      `- Update commands: ${updateCmds}`,
      `- Verify command: ${client.verifyCommand}`,
      `- Notes: ${client.notes}`,
      `- Reviewer direct writes: ${client.directWrites}`,
      `- Reviewer external connectors: ${client.externalConnectors}`,
      `- Reviewer hooks/shell: ${client.hooksShell}`,
      `- Reviewer status: ${client.isolationStatus}`,
    ].join('\n');
  }).join('\n\n');

  const entryLines = PUBLIC_ENTRIES.map(
    (entry) => `- \`${entry.name}\`: ${entry.purpose} Boundary: ${entry.boundary}`
  ).join('\n');

  const procedureLines = INTERNAL_PROCEDURES.map((p) => `- \`procedures/${p}\``).join('\n');
  const referenceLines = ON_DEMAND_REFERENCES.map((r) => `- \`references/${r}\``).join('\n');
  const roleLines = INDEPENDENT_ROLES.map((r) => `- **${r.name}** (\`${r.path}\`): ${r.summary}`).join('\n');
  const toolLines = NATIVE_TS_TOOLS.map((t) => `- \`scripts/${t}\``).join('\n');
  const boundaryLines = CORE_BOUNDARIES.map((b) => `- **${b.label}:** ${b.detail}`).join('\n');
  const guardrailLines = LOT_C_GUARDRAILS.map((g) => `- **${g.label}:** ${g.detail}`).join('\n');
  const retiredLine = RETIRED_WORKFLOWS.map((w) => `\`${w}\``).join(', ');

  const isolationTable = [
    '| Client | Direct writes | External connectors | Hooks / shell | Status |',
    '| --- | --- | --- | --- | --- |',
    ...CLIENTS.map(
      (c) => `| ${c.name} | ${c.directWrites} | ${c.externalConnectors} | ${c.hooksShell} | ${c.isolationStatus} |`
    ),
  ].join('\n');

  const body = [
    '# Mirage — Full Technical Reference for Coding Agents',
    '',
    `Upstream repository: ${repository}`,
    `Version: ${version}`,
    `Commit: ${commit}`,
    `License: MIT (https://github.com/Acrazie/mirage/blob/main/LICENSE)`,
    '',
    '## Canonical URLs',
    '',
    `- Home: ${siteUrl}/`,
    `- Index: ${siteUrl}/llms.txt`,
    `- Agents guide: ${siteUrl}/agents`,
    `- Isolation matrix: ${siteUrl}/reference#isolation-matrix`,
    `- Install guide: ${siteUrl}/install`,
    `- Workflows guide: ${siteUrl}/workflows`,
    '',
    '## Supported Clients',
    '',
    'Always install from the verified `Acrazie/mirage` source. Never overwrite or disable a third-party plugin with the same name.',
    '',
    clientSections,
    '',
    '## Reviewer 3-Channel Read-Only Isolation Matrix',
    '',
    isolationTable,
    '',
    '## Public Entries (5)',
    '',
    'Every entry requires explicit invocation and never auto-activates. Codex uses `$mirage:`; Claude Code, Cursor, and Antigravity use `/mirage:`.',
    '',
    entryLines,
    '',
    '## Internal Procedures (8)',
    '',
    procedureLines,
    '',
    '## On-Demand References (10)',
    '',
    referenceLines,
    '',
    '## Independent Roles (2)',
    '',
    roleLines,
    '',
    '## Native TypeScript Tools (4 + shared helper)',
    '',
    toolLines,
    `- \`scripts/${SHARED_INTERNAL_TOOL}\` (shared internal path-confinement helper)`,
    '',
    '## Core Boundaries',
    '',
    boundaryLines,
    '',
    '## Portable Target-Repo Guardrails (setup Lot C)',
    '',
    'Mirage bundles zero runtime hooks inside the plugin itself. `setup` Lot C offers four optional guardrails only when absent without overriding an existing hooks tool:',
    '',
    guardrailLines,
    '',
    '## Retired Workflows',
    '',
    `Mirage permanently removes autonomous loops and multi-agent delegation: ${retiredLine}.`,
    '',
    '## Upstream Guides',
    '',
    '- Contributing guide: https://github.com/Acrazie/mirage/blob/main/docs/07-contributing.md',
    '- Verification guide: https://github.com/Acrazie/mirage/blob/main/docs/08-verification.md',
    '- Changelog: https://github.com/Acrazie/mirage/blob/main/CHANGELOG.md',
    '- License: https://github.com/Acrazie/mirage/blob/main/LICENSE',
    '',
  ].join('\n');

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
