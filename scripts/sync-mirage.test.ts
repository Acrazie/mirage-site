import { describe, expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkSync, syncMirage } from './sync-mirage.ts';
import { resolveInitialClient } from '../src/data/clients.ts';
import {
  canStepNext,
  canStepPrevious,
  createInitialWalkthroughState,
  getActiveStep,
  stepNext,
  stepPrevious,
  switchPath,
  switchScenario,
} from '../src/data/walkthrough.ts';

function git(cwd: string, args: string[]): string {
  return execFileSync('git', ['-C', cwd, ...args], { stdio: ['ignore', 'pipe', 'pipe'] })
    .toString('utf8')
    .trim();
}

function sha256(buf: Buffer | string): string {
  return createHash('sha256').update(buf).digest('hex');
}

function initGitRepo(dir: string): void {
  git(dir, ['init', '-b', 'main']);
  git(dir, ['config', 'user.name', 'Test']);
  git(dir, ['config', 'user.email', 'test@example.com']);
}

function createFixturePair(): {
  root: string;
  upstream: string;
  site: string;
  cleanup: () => void;
} {
  const root = mkdtempSync(join(tmpdir(), 'mirage-sync-test-'));
  const upstream = join(root, 'upstream');
  const site = join(root, 'site');
  mkdirSync(upstream, { recursive: true });
  mkdirSync(site, { recursive: true });

  const repoSite = process.cwd();
  cpSync(join(repoSite, 'src/assets'), join(site, 'src/assets'), { recursive: true });
  mkdirSync(join(site, 'public'), { recursive: true });
  cpSync(join(repoSite, 'public/favicon.svg'), join(site, 'public/favicon.svg'));
  cpSync(join(repoSite, 'public/og-image.png'), join(site, 'public/og-image.png'));
  mkdirSync(join(site, 'src/data'), { recursive: true });
  writeFileSync(join(site, 'README.md'), '# initial site\n');

  // Build matching upstream committed tree.
  mkdirSync(join(upstream, 'mirage'), { recursive: true });
  mkdirSync(join(upstream, 'docs/diagrams'), { recursive: true });
  writeFileSync(join(upstream, 'mirage/plugin.json'), JSON.stringify({ version: '3.5.1' }, null, 2));
  for (const doc of [
    'docs/01-install.md',
    'docs/02-first-task.md',
    'docs/03-workflows.md',
    'docs/04-multiple-prs.md',
    'docs/05-how-mirage-works.md',
    'docs/06-reference.md',
    'docs/07-contributing.md',
    'docs/08-verification.md',
    'CHANGELOG.md',
    'LICENSE',
  ]) {
    writeFileSync(join(upstream, doc), `# ${doc}\nInitial content.\n`);
  }
  const origManifest = JSON.parse(readFileSync(join(repoSite, 'src/data/mirage-source.json'), 'utf8'));
  for (const [localPath, entry] of Object.entries(origManifest.copiedAssets as Record<string, { upstreamPath: string }>)) {
    writeFileSync(join(upstream, entry.upstreamPath), readFileSync(join(site, localPath)));
  }
  writeFileSync(join(upstream, 'docs/mirage-banner.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]));
  writeFileSync(join(upstream, '.gitignore'), 'ignored-doc.md\n');

  initGitRepo(upstream);
  git(upstream, ['add', '.']);
  git(upstream, ['commit', '-m', 'init upstream']);
  const upstreamCommit = git(upstream, ['rev-parse', 'HEAD']);

  const factualDocs: Record<string, string> = {};
  for (const p of [
    'mirage/plugin.json',
    'docs/01-install.md',
    'docs/02-first-task.md',
    'docs/03-workflows.md',
    'docs/04-multiple-prs.md',
    'docs/05-how-mirage-works.md',
    'docs/06-reference.md',
  ]) {
    factualDocs[p] = sha256(readFileSync(join(upstream, p)));
  }
  const bannerSha = sha256(readFileSync(join(upstream, 'docs/mirage-banner.png')));
  const svgSha = sha256(readFileSync(join(upstream, 'docs/mirage.svg')));
  const manifest = {
    upstream: { repository: 'Acrazie/mirage', version: '3.5.1', commit: upstreamCommit },
    factualDocs,
    copiedAssets: origManifest.copiedAssets,
    generatedDerivatives: {
      'src/assets/mirage-banner.webp': {
        sourcePath: 'docs/mirage-banner.png',
        sourceSha256: bannerSha,
        outputSha256: sha256(readFileSync(join(site, 'src/assets/mirage-banner.webp'))),
        maxBytes: 256000,
      },
      'src/assets/mirage-banner.png': {
        sourcePath: 'docs/mirage-banner.png',
        sourceSha256: bannerSha,
        outputSha256: sha256(readFileSync(join(site, 'src/assets/mirage-banner.png'))),
        maxBytes: 358400,
      },
      'public/og-image.png': {
        sourcePath: 'docs/mirage-banner.png',
        sourceSha256: bannerSha,
        outputSha256: sha256(readFileSync(join(site, 'public/og-image.png'))),
        maxBytes: 256000,
      },
      'public/favicon.svg': {
        sourcePath: 'docs/mirage.svg',
        sourceSha256: svgSha,
        outputSha256: sha256(readFileSync(join(site, 'public/favicon.svg'))),
        maxBytes: 4096,
      },
    },
    verifiedOutboundPaths: origManifest.verifiedOutboundPaths,
  };
  writeFileSync(join(site, 'src/data/mirage-source.json'), JSON.stringify(manifest, null, 2) + '\n');

  initGitRepo(site);
  git(site, ['add', '.']);
  git(site, ['commit', '-m', 'init site']);

  return {
    root,
    upstream,
    site,
    cleanup: () => rmSync(root, { recursive: true, force: true }),
  };
}

function makeFakeValidPng(width: number, height: number): Buffer {
  const buf = Buffer.alloc(32, 0);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write('IHDR', 12, 'ascii');
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
}

function makeFakeValidWebp(): Buffer {
  const buf = Buffer.alloc(32, 0);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32BE(24, 4);
  buf.write('WEBP', 8, 'ascii');
  return buf;
}

describe('sync-mirage provenance & recovery (AC-07)', () => {
  test('rejects dirty upstream checkout', () => {
    const fx = createFixturePair();
    try {
      writeFileSync(join(fx.upstream, 'docs/01-install.md'), 'uncommitted change\n');
      expect(() => syncMirage({ siteRoot: fx.site, sourceDir: fx.upstream })).toThrow(/dirty/i);
    } finally {
      fx.cleanup();
    }
  });

  test('rejects dirty sync-owned paths in website repo', () => {
    const fx = createFixturePair();
    try {
      writeFileSync(join(fx.site, 'src/assets/mirage.svg'), '<svg></svg>');
      expect(() => syncMirage({ siteRoot: fx.site, sourceDir: fx.upstream })).toThrow(/uncommitted changes/i);
    } finally {
      fx.cleanup();
    }
  });

  test('rejects changed factual doc without --ack-factual-reconciled and accepts with flag', () => {
    const fx = createFixturePair();
    try {
      writeFileSync(join(fx.upstream, 'docs/01-install.md'), '# Install\nUpdated command.\n');
      git(fx.upstream, ['add', 'docs/01-install.md']);
      git(fx.upstream, ['commit', '-m', 'update install']);

      expect(() => syncMirage({ siteRoot: fx.site, sourceDir: fx.upstream })).toThrow(/ack-factual-reconciled/i);

      const res = syncMirage({
        siteRoot: fx.site,
        sourceDir: fx.upstream,
        ackFactualReconciled: true,
      });
      expect(res.ok).toBe(true);
      expect(res.changedFactualDocs).toEqual(['docs/01-install.md']);
      expect(checkSync(fx.site).ok).toBe(true);
    } finally {
      fx.cleanup();
    }
  });

  test('rejects ignored local file masking a missing committed outbound path', () => {
    const fx = createFixturePair();
    try {
      git(fx.upstream, ['rm', 'CHANGELOG.md']);
      writeFileSync(join(fx.upstream, '.gitignore'), 'CHANGELOG.md\n');
      git(fx.upstream, ['add', '.gitignore']);
      git(fx.upstream, ['commit', '-m', 'remove CHANGELOG from committed tree']);
      // Ignored local file keeps git status clean while masking missing committed path.
      writeFileSync(join(fx.upstream, 'CHANGELOG.md'), '# ignored fake\n');
      expect(git(fx.upstream, ['status', '--porcelain'])).toBe('');
      expect(() => syncMirage({ siteRoot: fx.site, sourceDir: fx.upstream })).toThrow(/missing from upstream/i);
    } finally {
      fx.cleanup();
    }
  });

  test('rejects blob/tree type mismatch on verifiedOutboundPaths', () => {
    const fx = createFixturePair();
    try {
      const m = JSON.parse(readFileSync(join(fx.site, 'src/data/mirage-source.json'), 'utf8'));
      m.verifiedOutboundPaths.push({ path: 'docs', type: 'blob' });
      writeFileSync(join(fx.site, 'src/data/mirage-source.json'), JSON.stringify(m, null, 2) + '\n');
      git(fx.site, ['add', 'src/data/mirage-source.json']);
      git(fx.site, ['commit', '-m', 'bad outbound type']);
      expect(() => syncMirage({ siteRoot: fx.site, sourceDir: fx.upstream })).toThrow(/type mismatch/i);
    } finally {
      fx.cleanup();
    }
  });

  test('handles derivative-only and combined factual+derivative changes properly', () => {
    const fx = createFixturePair();
    try {
      // Modify both docs/01-install.md AND docs/mirage-banner.png in upstream.
      writeFileSync(join(fx.upstream, 'docs/01-install.md'), '# Install\nCombined edit.\n');
      writeFileSync(join(fx.upstream, 'docs/mirage-banner.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9, 9, 9]));
      git(fx.upstream, ['add', '.']);
      git(fx.upstream, ['commit', '-m', 'combined change']);

      const derivDir = join(fx.root, 'external-derivs');
      mkdirSync(derivDir, { recursive: true });
      writeFileSync(join(derivDir, 'mirage-banner.webp'), makeFakeValidWebp());
      writeFileSync(join(derivDir, 'mirage-banner.png'), makeFakeValidPng(1280, 510));
      writeFileSync(join(derivDir, 'og-image.png'), makeFakeValidPng(1200, 630));

      // Supplying only --ack-factual-reconciled must fail.
      expect(() =>
        syncMirage({ siteRoot: fx.site, sourceDir: fx.upstream, ackFactualReconciled: true })
      ).toThrow(/derivatives-dir/i);

      // Supplying only --derivatives-dir must fail.
      expect(() =>
        syncMirage({ siteRoot: fx.site, sourceDir: fx.upstream, derivativesDir: derivDir })
      ).toThrow(/ack-factual-reconciled/i);

      // Supplying both must succeed and pass offline checkSync.
      const res = syncMirage({
        siteRoot: fx.site,
        sourceDir: fx.upstream,
        derivativesDir: derivDir,
        ackFactualReconciled: true,
      });
      expect(res.ok).toBe(true);
      expect(res.changedFactualDocs).toEqual(['docs/01-install.md']);
      expect(res.changedDerivatives.length).toBe(3);
      expect(checkSync(fx.site).ok).toBe(true);
    } finally {
      fx.cleanup();
    }
  });

  test('interrupted-promotion recovery restores baseline while preserving unrelated edits', () => {
    const fx = createFixturePair();
    try {
      // Unrelated unstaged edit outside sync-owned paths.
      writeFileSync(join(fx.site, 'README.md'), '# unrelated local edit\n');
      // Simulate interrupted promotion: one SVG overwritten while manifest still holds prior digest.
      writeFileSync(join(fx.site, 'src/assets/mirage.svg'), '<svg><title>Corrupted</title></svg>');

      // (1) Offline checkSync rejects inconsistent intermediate state.
      expect(() => checkSync(fx.site)).toThrow(/SHA-256 mismatch/i);

      // (2) Scoped recovery restores sync-owned paths only.
      git(fx.site, ['checkout', '--', 'src/assets/', 'public/favicon.svg', 'public/og-image.png', 'src/data/mirage-source.json']);

      // (3) Offline checkSync succeeds again.
      expect(checkSync(fx.site).ok).toBe(true);

      // (4) Unrelated edit in README.md remains intact.
      expect(readFileSync(join(fx.site, 'README.md'), 'utf8')).toBe('# unrelated local edit\n');
    } finally {
      fx.cleanup();
    }
  });
});

describe('walkthrough state machine (AC-06)', () => {
  test('enforces permitted states, mutation gates, terminal clamps, and resets', () => {
    let s = createInitialWalkthroughState();
    expect(s).toEqual({ path: 'spec-gated', scenario: 'normal', stepIndex: 0 });
    expect(canStepPrevious(s)).toBe(false);
    expect(canStepNext(s)).toBe(true);

    // Steps 0..3 keep 0 files modified; 4..5 show Authorized edits only.
    for (let i = 0; i <= 3; i++) {
      expect(getActiveStep(s).mutationStatus).toBe('0 files modified');
      s = stepNext(s);
    }
    expect(s.stepIndex).toBe(4);
    expect(getActiveStep(s).mutationStatus).toBe('Authorized edits only');
    s = stepNext(s);
    expect(s.stepIndex).toBe(5);
    expect(canStepNext(s)).toBe(false);

    // Late-step scenario switch (5 -> hash-drift) resets stepIndex to 0.
    s = switchScenario(s, 'hash-drift');
    expect(s).toEqual({ path: 'spec-gated', scenario: 'hash-drift', stepIndex: 0 });
    s = stepNext(stepNext(stepNext(s)));
    expect(s.stepIndex).toBe(3);
    expect(canStepNext(s)).toBe(false);
    expect(getActiveStep(s).mutationStatus).toContain('Edits halted (0 files modified)');

    // Path switch from failed spec-gated resets scenario to normal & stepIndex to 0.
    s = switchPath(s, 'read-only');
    expect(s).toEqual({ path: 'read-only', scenario: 'normal', stepIndex: 0 });
    expect(getActiveStep(s).mutationStatus).toBe('0 files modified');
    expect(switchScenario(s, 'hash-drift')).toEqual({ path: 'read-only', scenario: 'normal', stepIndex: 0 });
    s = stepNext(s);
    expect(s.stepIndex).toBe(1);
    expect(canStepNext(s)).toBe(false);
    expect(stepPrevious(stepPrevious(s)).stepIndex).toBe(0);
  });
});

describe('client precedence helper (AC-05)', () => {
  test('applies ?client > #id (/install) > stored > codex and ignores invalid query', () => {
    expect(
      resolveInitialClient({ search: '?client=codex', hash: '#cursor', isInstallPage: true, storedClient: 'antigravity' })
    ).toBe('codex');
    expect(
      resolveInitialClient({ search: '?client=invalid', hash: '#cursor', isInstallPage: true, storedClient: 'antigravity' })
    ).toBe('cursor');
    expect(
      resolveInitialClient({ search: '?client=invalid', hash: '#cursor', isInstallPage: false, storedClient: 'antigravity' })
    ).toBe('antigravity');
    expect(
      resolveInitialClient({ search: '', hash: '', isInstallPage: false, storedClient: null })
    ).toBe('codex');
  });
});
