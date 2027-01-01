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
import { parse } from 'node-html-parser';
import { checkSync, syncMirage, validateDerivativeFormat, validateManifestSchema } from './sync-mirage.ts';
import {
  countWords,
  validateHomeDoc,
  validateHtmlCspHygiene,
  validateLlmsFullTxt,
  validateLlmsTxt,
  validateSitemapXml,
} from './check-site.ts';
import { CLIENTS, resolveInitialClient } from '../src/data/clients.ts';
import {
  CORE_BOUNDARIES,
  DEFAULT_SITE_URL,
  INDEPENDENT_ROLES,
  INTERNAL_PROCEDURES,
  LOT_C_GUARDRAILS,
  NATIVE_TS_TOOLS,
  ON_DEMAND_REFERENCES,
  PUBLIC_ENTRIES,
  RETIRED_WORKFLOWS,
  SHARED_INTERNAL_TOOL,
} from '../src/data/mirage-facts.ts';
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

function makeFakeValidPng(width: number, height: number, extraBytes = 0): Buffer {
  const buf = Buffer.alloc(32 + extraBytes, 0);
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
  cpSync(join(repoSite, 'public/apple-touch-icon.png'), join(site, 'public/apple-touch-icon.png'));
  mkdirSync(join(site, 'src/data'), { recursive: true });
  writeFileSync(join(site, 'README.md'), '# initial site\n');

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
      'public/apple-touch-icon.png': {
        sourcePath: 'docs/mirage.svg',
        sourceSha256: svgSha,
        outputSha256: sha256(readFileSync(join(site, 'public/apple-touch-icon.png'))),
        maxBytes: 16384,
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

function buildValidLlmsFullSample(siteUrl: string): string {
  const clientSections = CLIENTS.map((client) =>
    [
      `### ${client.name}`,
      '',
      `- Command prefix: ${client.commandPrefix}`,
      `- Manifest path: ${client.manifestPath}`,
      `- Install steps: ${client.installSteps}`,
      `- Install commands: ${client.installCommands.join(' ; ')}`,
      `- Update steps: ${client.updateSteps}`,
      `- Update commands: ${client.updateCommands.join(' ; ')}`,
      `- Verify command: ${client.verifyCommand}`,
      `- Notes: ${client.notes}`,
      `- Reviewer direct writes: ${client.directWrites}`,
      `- Reviewer external connectors: ${client.externalConnectors}`,
      `- Reviewer hooks/shell: ${client.hooksShell}`,
      `- Reviewer status: ${client.isolationStatus}`,
    ].join('\n')
  ).join('\n\n');

  return [
    '# Mirage — Full Technical Reference for Coding Agents',
    'Version: 3.5.1',
    'Commit: 515c09b9bd0213a6330f8d92640bbc1eed23ddcd',
    `- Home: ${siteUrl}/`,
    `- Index: ${siteUrl}/llms.txt`,
    `- Agents guide: ${siteUrl}/agents`,
    `- Isolation matrix: ${siteUrl}/reference#isolation-matrix`,
    '## Supported Clients',
    clientSections,
    '## Public Entries (5)',
    ...PUBLIC_ENTRIES.map((e) => `- \`${e.name}\`: ${e.purpose}`),
    '## Internal Procedures (8)',
    ...INTERNAL_PROCEDURES.map((p) => `- \`procedures/${p}\``),
    '## On-Demand References (10)',
    ...ON_DEMAND_REFERENCES.map((r) => `- \`references/${r}\``),
    '## Independent Roles (2)',
    ...INDEPENDENT_ROLES.map((r) => `- \`${r.path}\``),
    '## Tools',
    ...NATIVE_TS_TOOLS.map((t) => `- \`scripts/${t}\``),
    `- \`scripts/${SHARED_INTERNAL_TOOL}\``,
    '## Core Boundaries',
    ...CORE_BOUNDARIES.map((b) => `- **${b.label}:** ${b.detail}`),
    '## Guardrails',
    ...LOT_C_GUARDRAILS.map((g) => `- **${g.label}:** ${g.detail}`),
    '## Retired',
    ...RETIRED_WORKFLOWS.map((w) => `\`${w}\``),
  ].join('\n');
}

function buildHomeHtml(opts: {
  heroLead?: string;
  visualProof?: string;
  switcherIntro?: string;
  walkthroughIntro?: string;
  extraMain?: string;
  duplicateLead?: boolean;
  omitSwitcherIntro?: boolean;
  extraWalkthroughWrapper?: boolean;
}): string {
  const hero = opts.heroLead ?? 'Short hero lead.';
  const proof = opts.visualProof ?? 'Visual proof text.';
  const sw = opts.switcherIntro ?? 'Switcher intro text.';
  const wt = opts.walkthroughIntro ?? 'Walkthrough intro text.';
  return `
    <main>
      <section data-section="opening-hero">
        <h1>Mirage</h1>
        <p class="hero-lead">${hero}</p>
        ${opts.duplicateLead ? '<p class="hero-lead">Extra lead.</p>' : ''}
      </section>
      <section data-section="visual-proof">
        <h2>Proof</h2>
        <p>${proof}</p>
        <svg><title>ignored</title><text>many ignored words inside svg element</text></svg>
      </section>
      <section data-section="client-switcher">
        <div class="section-heading">
          <h2>Install</h2>
          ${opts.omitSwitcherIntro ? '' : `<p>${sw}</p>`}
        </div>
        <div data-client-switcher>ignored widget words repeated here</div>
      </section>
      <section data-section="lifecycle-walkthrough">
        <div class="section-heading">
          <h2>Walkthrough</h2>
          <p>${wt}</p>
        </div>
        <div data-walkthrough>ignored walkthrough words here</div>
      </section>
      <section data-section="architecture-snapshot">
        <h2>Architecture</h2>
        <div class="facts-list">
          <div><div class="fact-value">30</div><div class="fact-label">Functional plugin files</div></div>
          <div><div class="fact-value">4</div><div class="fact-label">Native client manifests</div></div>
          <div><div class="fact-value">8</div><div class="fact-label">Internal procedures</div></div>
          <div><div class="fact-value">4</div><div class="fact-label">Native TS tools</div></div>
        </div>
        <p>Human-gated Draft PRs. See <a href="/reference#isolation-matrix">isolation matrix</a>.</p>
      </section>
      <section data-section="explore-more" ${opts.extraWalkthroughWrapper ? 'data-walkthrough' : ''}>
        <h2>Explore</h2>
        ${opts.extraMain ?? '<a href="/install">Install</a>'}
      </section>
    </main>
  `;
}

describe('sync-mirage provenance & schema (AC-07, AC-14)', () => {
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
      writeFileSync(join(fx.site, 'public/apple-touch-icon.png'), makeFakeValidPng(180, 180));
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

  test('validates apple-touch-icon.png dimensions and byte budget', () => {
    expect(() => validateDerivativeFormat('public/apple-touch-icon.png', makeFakeValidPng(128, 128), 16384)).toThrow(
      /180x180/
    );
    expect(() =>
      validateDerivativeFormat('public/apple-touch-icon.png', makeFakeValidPng(180, 180, 17000), 16384)
    ).toThrow(/exceeds maxBytes/i);
    expect(() => validateDerivativeFormat('public/apple-touch-icon.png', makeFakeValidPng(180, 180), 16384)).not.toThrow();
  });

  test('rejects redirected sourcePath, substituted copiedAssets, jointly wrong icon hash, and divergent banner hash', () => {
    const base = JSON.parse(readFileSync(join(process.cwd(), 'src/data/mirage-source.json'), 'utf8'));
    expect(() => validateManifestSchema(base)).not.toThrow();

    // Redirected apple-touch-icon sourcePath.
    const redirected = structuredClone(base);
    redirected.generatedDerivatives['public/apple-touch-icon.png'].sourcePath = 'docs/mirage-banner.png';
    expect(() => validateManifestSchema(redirected)).toThrow(/sourcePath/);

    // Jointly incorrect icon sourceSha256 diverging from copiedAssets["src/assets/mirage.svg"].sha256.
    const wrongIcon = structuredClone(base);
    const fakeSha = 'a'.repeat(64);
    wrongIcon.generatedDerivatives['public/favicon.svg'].sourceSha256 = fakeSha;
    wrongIcon.generatedDerivatives['public/apple-touch-icon.png'].sourceSha256 = fakeSha;
    expect(() => validateManifestSchema(wrongIcon)).toThrow(/mirage\.svg/);

    // Divergent banner sourceSha256.
    const wrongBanner = structuredClone(base);
    wrongBanner.generatedDerivatives['public/og-image.png'].sourceSha256 = 'b'.repeat(64);
    expect(() => validateManifestSchema(wrongBanner)).toThrow(/Banner derivative sourceSha256/);

    // Substituted copiedAssets path.
    const substitutedCopied = structuredClone(base);
    substitutedCopied.copiedAssets['src/assets/mirage.svg'].upstreamPath = 'docs/other.svg';
    expect(() => validateManifestSchema(substitutedCopied)).toThrow(/upstreamPath/);
  });

  test('requires both favicon.svg and apple-touch-icon.png when docs/mirage.svg changes', () => {
    const fx = createFixturePair();
    try {
      writeFileSync(join(fx.upstream, 'docs/mirage.svg'), '<svg viewBox="0 0 40 40"><title>Mirage v2</title></svg>');
      git(fx.upstream, ['add', 'docs/mirage.svg']);
      git(fx.upstream, ['commit', '-m', 'update mirage.svg']);

      const derivDir = join(fx.root, 'icon-derivs');
      mkdirSync(derivDir, { recursive: true });
      writeFileSync(join(derivDir, 'favicon.svg'), '<svg viewBox="0 0 40 40"><title>Mirage v2</title></svg>');

      // Missing apple-touch-icon.png must fail even when favicon.svg is provided.
      expect(() =>
        syncMirage({ siteRoot: fx.site, sourceDir: fx.upstream, derivativesDir: derivDir })
      ).toThrow(/apple-touch-icon\.png/);

      // Providing both succeeds and passes checkSync (16 assets).
      writeFileSync(join(derivDir, 'apple-touch-icon.png'), makeFakeValidPng(180, 180));
      const res = syncMirage({ siteRoot: fx.site, sourceDir: fx.upstream, derivativesDir: derivDir });
      expect(res.ok).toBe(true);
      expect(res.changedDerivatives.sort()).toEqual(['public/apple-touch-icon.png', 'public/favicon.svg']);
      expect(checkSync(fx.site).checkedFiles).toBe(16);
    } finally {
      fx.cleanup();
    }
  });

  test('handles combined factual+derivative changes properly', () => {
    const fx = createFixturePair();
    try {
      writeFileSync(join(fx.upstream, 'docs/01-install.md'), '# Install\nCombined edit.\n');
      writeFileSync(join(fx.upstream, 'docs/mirage-banner.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9, 9, 9]));
      git(fx.upstream, ['add', '.']);
      git(fx.upstream, ['commit', '-m', 'combined change']);

      const derivDir = join(fx.root, 'external-derivs');
      mkdirSync(derivDir, { recursive: true });
      writeFileSync(join(derivDir, 'mirage-banner.webp'), makeFakeValidWebp());
      writeFileSync(join(derivDir, 'mirage-banner.png'), makeFakeValidPng(1280, 510));
      writeFileSync(join(derivDir, 'og-image.png'), makeFakeValidPng(1200, 630));

      expect(() =>
        syncMirage({ siteRoot: fx.site, sourceDir: fx.upstream, ackFactualReconciled: true })
      ).toThrow(/derivatives-dir/i);
      expect(() =>
        syncMirage({ siteRoot: fx.site, sourceDir: fx.upstream, derivativesDir: derivDir })
      ).toThrow(/ack-factual-reconciled/i);

      const res = syncMirage({
        siteRoot: fx.site,
        sourceDir: fx.upstream,
        derivativesDir: derivDir,
        ackFactualReconciled: true,
      });
      expect(res.ok).toBe(true);
      expect(res.changedFactualDocs).toEqual(['docs/01-install.md']);
      expect(res.changedDerivatives.length).toBe(3);
      expect(checkSync(fx.site).checkedFiles).toBe(16);
    } finally {
      fx.cleanup();
    }
  });

  test('interrupted-promotion recovery restores all 5 sync-owned scopes preserving README.md', () => {
    const fx = createFixturePair();
    try {
      writeFileSync(join(fx.site, 'README.md'), '# unrelated local edit\n');
      writeFileSync(join(fx.site, 'public/apple-touch-icon.png'), makeFakeValidPng(180, 180, 5));

      expect(() => checkSync(fx.site)).toThrow(/SHA-256 mismatch/i);

      git(fx.site, [
        'checkout',
        '--',
        'src/assets/',
        'public/favicon.svg',
        'public/og-image.png',
        'public/apple-touch-icon.png',
        'src/data/mirage-source.json',
      ]);

      expect(checkSync(fx.site).checkedFiles).toBe(16);
      expect(readFileSync(join(fx.site, 'README.md'), 'utf8')).toBe('# unrelated local edit\n');
    } finally {
      fx.cleanup();
    }
  });
});

describe('home word-count and CSP helpers (AC-11, AC-13, AC-14)', () => {
  const words = (n: number) => Array.from({ length: n }, (_, i) => `w${i}`).join(' ');

  test('countWords handles nested elements, adjacent block nodes, and exclusions', () => {
    const doc = parse(
      '<div><p>one<span>two</span></p><p>three</p><svg><text>skip me</text></svg><div data-client-switcher>skip</div><div data-walkthrough>skip</div></div>'
    );
    expect(countWords(doc)).toBe(3);
  });

  test('validateHomeDoc enforces exact selector count, non-empty min, and upper caps', () => {
    expect(() => validateHomeDoc(parse(buildHomeHtml({ heroLead: words(25) })))).not.toThrow();
    expect(() => validateHomeDoc(parse(buildHomeHtml({ heroLead: words(26) })))).toThrow(/Hero lead/);
    expect(() => validateHomeDoc(parse(buildHomeHtml({ heroLead: '' })))).toThrow(/Hero lead/);
    expect(() => validateHomeDoc(parse(buildHomeHtml({ heroLead: '   ' })))).toThrow(/Hero lead/);

    expect(() => validateHomeDoc(parse(buildHomeHtml({ visualProof: words(35) })))).not.toThrow();
    expect(() => validateHomeDoc(parse(buildHomeHtml({ visualProof: words(36) })))).toThrow(/visual-proof/);
    expect(() => validateHomeDoc(parse(buildHomeHtml({ visualProof: '' })))).toThrow(/visual-proof/);

    expect(() => validateHomeDoc(parse(buildHomeHtml({ switcherIntro: words(20) })))).not.toThrow();
    expect(() => validateHomeDoc(parse(buildHomeHtml({ switcherIntro: words(21) })))).toThrow(/client-switcher intro/);

    expect(() => validateHomeDoc(parse(buildHomeHtml({ walkthroughIntro: words(20) })))).not.toThrow();
    expect(() => validateHomeDoc(parse(buildHomeHtml({ walkthroughIntro: words(21) })))).toThrow(/lifecycle-walkthrough intro/);

    // 220 vs 221 total words in <main>.
    const baseCount = countWords(parse(buildHomeHtml({ extraMain: '' })).querySelector('main')!);
    expect(() =>
      validateHomeDoc(parse(buildHomeHtml({ extraMain: `<p>${words(220 - baseCount)}</p>` })))
    ).not.toThrow();
    expect(() =>
      validateHomeDoc(parse(buildHomeHtml({ extraMain: `<p>${words(221 - baseCount)}</p>` })))
    ).toThrow(/1\.\.220/);

    // Missing or duplicate selectors rejected.
    expect(() => validateHomeDoc(parse(buildHomeHtml({ duplicateLead: true })))).toThrow(/exactly 1/);
    expect(() => validateHomeDoc(parse(buildHomeHtml({ omitSwitcherIntro: true })))).toThrow(/exactly 1/);
  });

  test('validateHtmlCspHygiene rejects inline style, <style>, on* handlers, bad module srcs, and inline scripts', () => {
    expect(() =>
      validateHtmlCspHygiene(parse('<div><script type="application/ld+json">{}</script><script type="module" src="/_astro/a.js"></script></div>'), '/')
    ).not.toThrow();
    expect(() => validateHtmlCspHygiene(parse('<script type="module" src="/_astro/bad.css"></script>'), '/')).toThrow(/Forbidden inline or external/);
    expect(() => validateHtmlCspHygiene(parse('<script type="module" src="/_astro/../other.js"></script>'), '/')).toThrow(/Forbidden inline or external/);
    expect(() => validateHtmlCspHygiene(parse('<p style="color:red">x</p>'), '/')).toThrow(/inline style/);
    expect(() => validateHtmlCspHygiene(parse('<style>.a{}</style>'), '/')).toThrow(/<style>/);
    expect(() => validateHtmlCspHygiene(parse('<svg onclick="alert(1)"></svg>'), '/')).toThrow(/event handler/);
    expect(() => validateHtmlCspHygiene(parse('<script>alert(1)</script>'), '/')).toThrow(/Forbidden inline/);
  });

  test('validateSitemapXml rejects unclosed XML and accepts hostnames containing 404 while excluding /404 paths', () => {
    const valid = (base: string) =>
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      ['/', '/install', '/workflows', '/reference', '/agents']
        .map((r) => `  <url>\n    <loc>${base}${r}</loc>\n  </url>`)
        .join('\n') +
      '\n</urlset>\n';

    expect(() => validateSitemapXml(valid('https://404.example.test'), 'https://404.example.test')).not.toThrow();
    expect(() => validateSitemapXml(valid(DEFAULT_SITE_URL).replace('</urlset>', ''), DEFAULT_SITE_URL)).toThrow(/closed <urlset>/);
    expect(() =>
      validateSitemapXml(valid(DEFAULT_SITE_URL).replace('/agents', '/404.html'), DEFAULT_SITE_URL)
    ).toThrow(/exclude 404 paths/);
  });

  test('validateHomeDoc rejects mismatched architecture figure pair', () => {
    const bad = buildHomeHtml({}).replace('<div class="fact-value">4</div><div class="fact-label">Native TS tools</div>', '<div class="fact-value">9</div><div class="fact-label">Native TS tools</div>');
    expect(() => validateHomeDoc(parse(bad))).toThrow(/figure #3 mismatch/);
  });
});

describe('llms.txt and llms-full.txt strict checks (AC-12, M2)', () => {
  test('rejects missing exact root URL even when /agents is present', () => {
    const sample = buildValidLlmsFullSample(DEFAULT_SITE_URL);
    expect(() =>
      validateLlmsFullTxt(sample, DEFAULT_SITE_URL, '3.5.1', '515c09b9bd0213a6330f8d92640bbc1eed23ddcd')
    ).not.toThrow();
    const withoutRoot = sample.replace(`- Home: ${DEFAULT_SITE_URL}/\n`, '');
    expect(() =>
      validateLlmsFullTxt(withoutRoot, DEFAULT_SITE_URL, '3.5.1', '515c09b9bd0213a6330f8d92640bbc1eed23ddcd')
    ).toThrow(new RegExp(`missing exact URL: ${DEFAULT_SITE_URL}/`));
  });

  test('rejects missing Cursor installSteps, updateSteps, repeated update command, and repeated isolation field', () => {
    const cursor = CLIENTS.find((c) => c.id === 'cursor')!;
    const sample = buildValidLlmsFullSample(DEFAULT_SITE_URL);

    // Omit Cursor installSteps.
    const noInstallSteps = sample.replace(`- Install steps: ${cursor.installSteps}\n`, '');
    expect(() =>
      validateLlmsFullTxt(noInstallSteps, DEFAULT_SITE_URL, '3.5.1', '515c09b9bd0213a6330f8d92640bbc1eed23ddcd')
    ).toThrow(/Install steps/);

    // Omit Cursor updateSteps.
    const noUpdateSteps = sample.replace(`- Update steps: ${cursor.updateSteps}\n`, '');
    expect(() =>
      validateLlmsFullTxt(noUpdateSteps, DEFAULT_SITE_URL, '3.5.1', '515c09b9bd0213a6330f8d92640bbc1eed23ddcd')
    ).toThrow(/Update steps/);

    // Omit Cursor update command even though install command holds the exact same URL.
    const noUpdateCmd = sample.replace(`- Update commands: ${cursor.updateCommands.join(' ; ')}\n`, '');
    expect(() =>
      validateLlmsFullTxt(noUpdateCmd, DEFAULT_SITE_URL, '3.5.1', '515c09b9bd0213a6330f8d92640bbc1eed23ddcd')
    ).toThrow(/Update commands/);

    // Omit one repeated "Unverified" isolation channel for Cursor.
    const noHooks = sample.replace(`- Reviewer hooks/shell: ${cursor.hooksShell}\n`, '');
    expect(() =>
      validateLlmsFullTxt(noHooks, DEFAULT_SITE_URL, '3.5.1', '515c09b9bd0213a6330f8d92640bbc1eed23ddcd')
    ).toThrow(/Reviewer hooks\/shell/);

    // Cross-client step substitution.
    const codex = CLIENTS.find((c) => c.id === 'codex')!;
    const swapped = sample.replace(`- Install steps: ${cursor.installSteps}`, `- Install steps: ${codex.installSteps}`);
    expect(() =>
      validateLlmsFullTxt(swapped, DEFAULT_SITE_URL, '3.5.1', '515c09b9bd0213a6330f8d92640bbc1eed23ddcd')
    ).toThrow(/Cursor.*Install steps/);
  });

  test('validateLlmsTxt checks exact root URL and rejects stale domain', () => {
    const valid = [
      '# Mirage',
      'v3.5.1 (515c09b9bd0213a6330f8d92640bbc1eed23ddcd)',
      `[full](https://example.test/llms-full.txt)`,
      `[agents](https://example.test/agents)`,
      `[home](https://example.test/)`,
      `[install](https://example.test/install)`,
      `[workflows](https://example.test/workflows)`,
      `[ref](https://example.test/reference)`,
      'https://github.com/Acrazie/mirage',
      'https://github.com/Acrazie/mirage/blob/main/docs/07-contributing.md',
      'https://github.com/Acrazie/mirage/blob/main/docs/08-verification.md',
      'https://github.com/Acrazie/mirage/blob/main/CHANGELOG.md',
      'https://github.com/Acrazie/mirage/blob/main/LICENSE',
    ].join('\n');
    expect(() =>
      validateLlmsTxt(valid, 'https://example.test', '3.5.1', '515c09b9bd0213a6330f8d92640bbc1eed23ddcd')
    ).not.toThrow();
    expect(() =>
      validateLlmsTxt(valid.replace('https://example.test/)', 'https://mirage.acrazie.dev/)'), 'https://example.test', '3.5.1', '515c09b9bd0213a6330f8d92640bbc1eed23ddcd')
    ).toThrow(/hardcoded default/);
  });
});

describe('walkthrough state machine (AC-06)', () => {
  test('enforces permitted states, mutation gates, terminal clamps, and resets', () => {
    let s = createInitialWalkthroughState();
    expect(s).toEqual({ path: 'spec-gated', scenario: 'normal', stepIndex: 0 });
    expect(canStepPrevious(s)).toBe(false);
    expect(canStepNext(s)).toBe(true);

    for (let i = 0; i <= 3; i++) {
      expect(getActiveStep(s).mutationStatus).toBe('0 files modified');
      s = stepNext(s);
    }
    expect(s.stepIndex).toBe(4);
    expect(getActiveStep(s).mutationStatus).toBe('Authorized edits only');
    s = stepNext(s);
    expect(s.stepIndex).toBe(5);
    expect(canStepNext(s)).toBe(false);

    s = switchScenario(s, 'hash-drift');
    expect(s).toEqual({ path: 'spec-gated', scenario: 'hash-drift', stepIndex: 0 });
    s = stepNext(stepNext(stepNext(s)));
    expect(s.stepIndex).toBe(3);
    expect(canStepNext(s)).toBe(false);
    expect(getActiveStep(s).mutationStatus).toContain('Edits halted (0 files modified)');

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
