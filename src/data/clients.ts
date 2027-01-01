export type ClientRecord = (
  | { id: 'codex'; commandPrefix: '$mirage:' }
  | { id: 'claude-code' | 'cursor' | 'antigravity'; commandPrefix: '/mirage:' }
) & {
  name: string;
  manifestPath: string;
  installSteps: string;
  installCommands: string[];
  updateSteps: string;
  updateCommands: string[];
  verifyCommand: string;
  directWrites: string;
  externalConnectors: string;
  hooksShell: string;
  isolationStatus: string;
  notes: string;
};

export type ClientId = ClientRecord['id'];

export const CLIENTS: readonly ClientRecord[] = [
  {
    id: 'codex',
    commandPrefix: '$mirage:',
    name: 'Codex',
    manifestPath: '.codex-plugin/plugin.json',
    installSteps: 'Add the Acrazie/mirage marketplace and install mirage@mirage.',
    installCommands: [
      'codex plugin marketplace add https://github.com/Acrazie/mirage.git',
      'codex plugin add mirage@mirage',
    ],
    updateSteps: 'Third-party Git marketplaces do not auto-update. Upgrade explicitly, then start a new session.',
    updateCommands: [
      'codex plugin marketplace upgrade mirage && codex plugin add mirage@mirage',
    ],
    verifyCommand: '$mirage:help',
    directWrites: '--sandbox read-only documented for CLI',
    externalConnectors: 'Profile-dependent',
    hooksShell: 'Profile-dependent',
    isolationStatus: 'Live LLM Reviewer session Unverified',
    notes: 'Native plugin marketplace (mirage@mirage). You can also run /plugins add Acrazie/mirage and /plugins install mirage@mirage inside Codex.',
  },
  {
    id: 'claude-code',
    commandPrefix: '/mirage:',
    name: 'Claude Code',
    manifestPath: '.claude-plugin/plugin.json',
    installSteps: 'Add the marketplace and install mirage@mirage inside Claude Code.',
    installCommands: [
      '/plugin marketplace add Acrazie/mirage',
      '/plugin install mirage@mirage',
    ],
    updateSteps: 'Enable Auto-update once under /plugin -> Marketplaces -> mirage, or update manually from your shell.',
    updateCommands: [
      'claude plugin marketplace update mirage && claude plugin update mirage@mirage',
    ],
    verifyCommand: '/mirage:help',
    directWrites: 'Tool allowlist / permission mode',
    externalConnectors: 'Host-configured',
    hooksShell: 'Not kernel-enforced unless sandboxed',
    isolationStatus: 'Live LLM Reviewer session Unverified',
    notes: 'Native plugin marketplace (mirage@mirage). Pass --scope user, project, or local if needed during manual updates.',
  },
  {
    id: 'cursor',
    commandPrefix: '/mirage:',
    name: 'Cursor',
    manifestPath: '.cursor-plugin/plugin.json',
    installSteps: 'Open Cursor plugin search, enter the repository URL, and install mirage from the verified Acrazie/mirage source.',
    installCommands: [
      'https://github.com/Acrazie/mirage',
    ],
    updateSteps: 'Documented update behavior (unverified locally): direct GitHub URL installs may stay pinned to the initial commit and require re-importing.',
    updateCommands: [
      'https://github.com/Acrazie/mirage',
    ],
    verifyCommand: '/mirage:help',
    directWrites: 'Unverified',
    externalConnectors: 'Unverified',
    hooksShell: 'Unverified',
    isolationStatus: 'cursor CLI absent locally',
    notes: 'May also expose /mode, /shape, /setup, /retro, and /help depending on the client loader. Stop instead of picking an unrelated homonym.',
  },
  {
    id: 'antigravity',
    commandPrefix: '/mirage:',
    name: 'Antigravity',
    manifestPath: 'plugin.json',
    installSteps: 'Install Mirage directly from GitHub with one command (tested locally in an isolated HOME).',
    installCommands: [
      'agy plugin install https://github.com/Acrazie/mirage/tree/main/mirage',
    ],
    updateSteps: 'Re-run the install command to replace the existing installation without creating a duplicate.',
    updateCommands: [
      'agy plugin install https://github.com/Acrazie/mirage/tree/main/mirage',
    ],
    verifyCommand: '/mirage:help',
    directWrites: 'Policy-only (run_command declared)',
    externalConnectors: 'Policy-only (lazy MCP declared)',
    hooksShell: 'Not kernel-blocked by host',
    isolationStatus: 'Does not enforce 3-channel isolation; post-hoc freeze-batch/verify-batch hashes cannot detect transient writes or MCP/network mutations',
    notes: 'Native plugin root (mirage). May also expose /mode, /shape, /setup, /retro, and /help depending on the client loader.',
  },
] as const;

export const CLIENT_IDS: readonly ClientId[] = ['codex', 'claude-code', 'cursor', 'antigravity'];

export function isClientId(value: unknown): value is ClientId {
  return typeof value === 'string' && (CLIENT_IDS as readonly string[]).includes(value);
}

export function getClientById(id: ClientId): ClientRecord {
  const found = CLIENTS.find((c) => c.id === id);
  if (!found) {
    throw new Error(`Unknown client id: ${String(id)}`);
  }
  return found;
}

export interface ResolveClientInput {
  search: string;
  hash: string;
  isInstallPage: boolean;
  storedClient: string | null;
}

export function resolveInitialClient(input: ResolveClientInput): ClientId {
  try {
    const params = new URLSearchParams(input.search);
    const queryClient = params.get('client');
    if (isClientId(queryClient)) {
      return queryClient;
    }
  } catch {
    // Ignore malformed search strings and continue down the precedence chain.
  }

  if (input.isInstallPage) {
    const fragment = input.hash.startsWith('#') ? input.hash.slice(1) : input.hash;
    if (isClientId(fragment)) {
      return fragment;
    }
  }

  if (isClientId(input.storedClient)) {
    return input.storedClient;
  }

  return 'codex';
}
