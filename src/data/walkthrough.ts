export type WalkthroughPath = 'read-only' | 'spec-gated';
export type SpecScenario = 'normal' | 'hash-drift' | 'two-failures';

export type WalkthroughState =
  | { path: 'read-only'; scenario: 'normal'; stepIndex: 0 | 1 }
  | { path: 'spec-gated'; scenario: 'normal'; stepIndex: 0 | 1 | 2 | 3 | 4 | 5 }
  | { path: 'spec-gated'; scenario: 'hash-drift'; stepIndex: 0 | 1 | 2 | 3 }
  | { path: 'spec-gated'; scenario: 'two-failures'; stepIndex: 0 | 1 | 2 | 3 | 4 };

export interface WalkthroughStep {
  title: string;
  actor: string;
  command: string;
  detail: string;
  mutationStatus: string;
  isHalt?: boolean;
}

export const WALKTHROUGH_STEPS: {
  'read-only': { normal: readonly WalkthroughStep[] };
  'spec-gated': {
    normal: readonly WalkthroughStep[];
    'hash-drift': readonly WalkthroughStep[];
    'two-failures': readonly WalkthroughStep[];
  };
} = {
  'read-only': {
    normal: [
      {
        title: 'Request',
        actor: 'Human',
        command: '$mirage:mode Explain how configuration loading works. Do not edit files.',
        detail: 'Mirage routes plain questions and explicit read-only requests directly to Investigation.',
        mutationStatus: '0 files modified',
      },
      {
        title: 'Investigation',
        actor: 'Main Agent',
        command: 'Read-only inspection (no edits, no spec required)',
        detail: 'Reads relevant source files, distinguishes observed facts from hypotheses, and answers directly.',
        mutationStatus: '0 files modified',
      },
    ],
  },
  'spec-gated': {
    normal: [
      {
        title: 'Design & Hash',
        actor: 'Main Agent',
        command: 'spec-integrity.mts hash --root . --spec docs/specs/YYYY/MM/subject.md --rev HEAD',
        detail: 'Checks prior decisions, drafts acceptance criteria with counterexamples, and freezes body and manifest SHA-256 digests.',
        mutationStatus: '0 files modified',
      },
      {
        title: 'Fresh Read-Only Reviewer',
        actor: 'Reviewer (fresh read-only)',
        command: 'spec-integrity.mts freeze-batch && verify-batch',
        detail: 'Audits frozen 0o444 snapshots in a fresh session with zero parent history until Ready for approval (0 blockers).',
        mutationStatus: '0 files modified',
      },
      {
        title: 'Human Spec Approval',
        actor: 'Human',
        command: 'Approve exact Body SHA-256 & Manifest SHA-256',
        detail: 'Accepts this exact specification revision. Approval alone does not authorize editing product files.',
        mutationStatus: '0 files modified',
      },
      {
        title: 'Separate Human Implementation Authorization & verify-spec/verify-consent',
        actor: 'Human & Main Agent',
        command: 'spec-integrity.mts verify-spec && spec-integrity.mts verify-consent --action implement',
        detail: 'Explicit permission to edit is granted separately, then path confinement and both digests are verified before the first edit.',
        mutationStatus: '0 files modified',
      },
      {
        title: 'Scoped Edits & Local Checks',
        actor: 'Main Agent',
        command: 'Reproduce → smallest complete fix → project checks',
        detail: 'Applies only the authorized unit, preserves unrelated behavior, and runs the configured verification commands.',
        mutationStatus: 'Authorized edits only',
      },
      {
        title: 'Fresh Verifier & Draft PR',
        actor: 'Verifier (fresh)',
        command: 'Draft PR with spec link, SHA-256, and per-criterion evidence',
        detail: 'Checks every criterion against the clean commit, opens a Draft PR (never auto-merge), and leaves Ready/merge to the human.',
        mutationStatus: 'Authorized edits only',
      },
    ],
    'hash-drift': [
      {
        title: 'Design & Hash',
        actor: 'Main Agent',
        command: 'spec-integrity.mts hash --root . --spec docs/specs/YYYY/MM/subject.md --rev HEAD',
        detail: 'Drafts the specification and computes exact Body SHA-256 and Manifest SHA-256 digests.',
        mutationStatus: '0 files modified',
      },
      {
        title: 'Fresh Read-Only Reviewer',
        actor: 'Reviewer (fresh read-only)',
        command: 'spec-integrity.mts freeze-batch && verify-batch',
        detail: 'Reviews the frozen snapshot and returns Ready for approval (0 blockers).',
        mutationStatus: '0 files modified',
      },
      {
        title: 'Human Spec Approval',
        actor: 'Human',
        command: 'Approve exact revision before a listed input changes',
        detail: 'Approves the reviewed SHA-256 revision. Afterwards, an input file or specification line drifts.',
        mutationStatus: '0 files modified',
      },
      {
        title: 'Separate Human Implementation Authorization & verify-spec/verify-consent mismatch (before any edit)',
        actor: 'Main Agent',
        command: 'spec-integrity.mts verify-spec --expected-body <sha> --expected-manifest <sha>  # exits 1',
        detail: 'SHA-256 mismatch invalidates consent before the first edit. Affected scope must be reassessed, re-reviewed, and re-approved.',
        mutationStatus: 'Edits halted (0 files modified) — reopen and re-approve',
        isHalt: true,
      },
    ],
    'two-failures': [
      {
        title: 'Design & Hash',
        actor: 'Main Agent',
        command: 'spec-integrity.mts hash --root . --spec docs/specs/YYYY/MM/subject.md --rev HEAD',
        detail: 'Drafts the specification and freezes body and manifest SHA-256 digests.',
        mutationStatus: '0 files modified',
      },
      {
        title: 'Fresh Read-Only Reviewer',
        actor: 'Reviewer (fresh read-only)',
        command: 'spec-integrity.mts freeze-batch && verify-batch',
        detail: 'Reviews the frozen snapshot until 0 blockers remain.',
        mutationStatus: '0 files modified',
      },
      {
        title: 'Human Spec Approval',
        actor: 'Human',
        command: 'Approve exact Body SHA-256 & Manifest SHA-256',
        detail: 'Accepts this exact revision before authorization.',
        mutationStatus: '0 files modified',
      },
      {
        title: 'Separate Human Implementation Authorization & verify-spec/verify-consent',
        actor: 'Human & Main Agent',
        command: 'spec-integrity.mts verify-spec && spec-integrity.mts verify-consent --action implement',
        detail: 'Verifies both human grants, path confinement, and exact hashes before editing.',
        mutationStatus: '0 files modified',
      },
      {
        title: '2 failed fix checks',
        actor: 'Main Agent',
        command: 'Stop patching symptoms — reassess root premise',
        detail: 'After two failed attempts on the same issue, Mirage stops instead of looping blindly and reports concrete findings to the human.',
        mutationStatus: 'Authorized edits halted after 2 failed checks — premise re-evaluation stop, report findings to human',
        isHalt: true,
      },
    ],
  },
};

export function createInitialWalkthroughState(): WalkthroughState {
  return { path: 'spec-gated', scenario: 'normal', stepIndex: 0 };
}

export function getStepsForState(state: WalkthroughState): readonly WalkthroughStep[] {
  if (state.path === 'read-only') {
    return WALKTHROUGH_STEPS['read-only'].normal;
  }
  return WALKTHROUGH_STEPS['spec-gated'][state.scenario];
}

export function getActiveStep(state: WalkthroughState): WalkthroughStep {
  const steps = getStepsForState(state);
  return steps[state.stepIndex] ?? steps[0]!;
}

export function getTerminalIndex(state: WalkthroughState): number {
  return getStepsForState(state).length - 1;
}

export function canStepPrevious(state: WalkthroughState): boolean {
  return state.stepIndex > 0;
}

export function canStepNext(state: WalkthroughState): boolean {
  return state.stepIndex < getTerminalIndex(state);
}

export function switchPath(_state: WalkthroughState, path: WalkthroughPath): WalkthroughState {
  if (path === 'read-only') {
    return { path: 'read-only', scenario: 'normal', stepIndex: 0 };
  }
  return { path: 'spec-gated', scenario: 'normal', stepIndex: 0 };
}

export function switchScenario(state: WalkthroughState, scenario: SpecScenario): WalkthroughState {
  if (state.path === 'read-only') {
    return { path: 'read-only', scenario: 'normal', stepIndex: 0 };
  }
  return { path: 'spec-gated', scenario, stepIndex: 0 };
}

export function stepPrevious(state: WalkthroughState): WalkthroughState {
  if (!canStepPrevious(state)) return state;
  return { ...state, stepIndex: (state.stepIndex - 1) as WalkthroughState['stepIndex'] } as WalkthroughState;
}

export function stepNext(state: WalkthroughState): WalkthroughState {
  if (!canStepNext(state)) return state;
  return { ...state, stepIndex: (state.stepIndex + 1) as WalkthroughState['stepIndex'] } as WalkthroughState;
}
