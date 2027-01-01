import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';

export interface OutboundEntry {
  path: string;
  type: 'blob' | 'tree';
}

export interface CopiedAssetEntry {
  upstreamPath: string;
  sha256: string;
}

export interface DerivativeEntry {
  sourcePath: string;
  sourceSha256: string;
  outputSha256: string;
  maxBytes: number;
}

export interface MirageSourceManifest {
  upstream: {
    repository: string;
    version: string;
    commit: string;
  };
  factualDocs: Record<string, string>;
  copiedAssets: Record<string, CopiedAssetEntry>;
  generatedDerivatives: Record<string, DerivativeEntry>;
  verifiedOutboundPaths: OutboundEntry[];
}

export const EXPECTED_FACTUAL_DOCS = [
  'mirage/plugin.json',
  'docs/01-install.md',
  'docs/02-first-task.md',
  'docs/03-workflows.md',
  'docs/04-multiple-prs.md',
  'docs/05-how-mirage-works.md',
  'docs/06-reference.md',
] as const;

export const EXPECTED_COPIED_ASSETS: Record<string, string> = {
  'src/assets/mirage.svg': 'docs/mirage.svg',
  'src/assets/diagrams/first-task.svg': 'docs/first-task.svg',
  'src/assets/diagrams/approval.svg': 'docs/diagrams/approval.svg',
  'src/assets/diagrams/build.svg': 'docs/diagrams/build.svg',
  'src/assets/diagrams/clients.svg': 'docs/diagrams/clients.svg',
  'src/assets/diagrams/delivery.svg': 'docs/diagrams/delivery.svg',
  'src/assets/diagrams/design.svg': 'docs/diagrams/design.svg',
  'src/assets/diagrams/entry.svg': 'docs/diagrams/entry.svg',
  'src/assets/diagrams/overview.svg': 'docs/diagrams/overview.svg',
  'src/assets/diagrams/routing.svg': 'docs/diagrams/routing.svg',
  'src/assets/diagrams/verification.svg': 'docs/diagrams/verification.svg',
};

export const EXPECTED_DERIVATIVE_SPECS: Record<string, { sourcePath: string; maxBytes: number }> = {
  'src/assets/mirage-banner.webp': { sourcePath: 'docs/mirage-banner.png', maxBytes: 256000 },
  'src/assets/mirage-banner.png': { sourcePath: 'docs/mirage-banner.png', maxBytes: 358400 },
  'public/og-image.png': { sourcePath: 'docs/mirage-banner.png', maxBytes: 256000 },
  'public/favicon.svg': { sourcePath: 'docs/mirage.svg', maxBytes: 4096 },
  'public/apple-touch-icon.png': { sourcePath: 'docs/mirage.svg', maxBytes: 16384 },
};

export const EXPECTED_DERIVATIVE_BUDGETS: Record<string, number> = Object.fromEntries(
  Object.entries(EXPECTED_DERIVATIVE_SPECS).map(([k, v]) => [k, v.maxBytes])
);

export const SYNC_OWNED_PATHS = [
  'src/assets/',
  'public/favicon.svg',
  'public/og-image.png',
  'public/apple-touch-icon.png',
  'src/data/mirage-source.json',
] as const;

const SHA256_RE = /^[a-f0-9]{64}$/;
const COMMIT_RE = /^[a-f0-9]{40}$/;

function sha256(buf: Buffer): string {
  return createHash('sha256').update(buf).digest('hex');
}

function isInside(parent: string, child: string): boolean {
  const rel = relative(parent, child);
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel);
}

function git(cwd: string, args: string[], maxBuffer = 25 * 1024 * 1024): Buffer {
  return execFileSync('git', ['-C', cwd, ...args], {
    maxBuffer,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function readManifest(siteRoot: string): MirageSourceManifest {
  const manifestPath = join(siteRoot, 'src/data/mirage-source.json');
  if (!existsSync(manifestPath)) {
    throw new Error(`Missing provenance manifest: ${manifestPath}`);
  }
  const raw = JSON.parse(readFileSync(manifestPath, 'utf8')) as unknown;
  validateManifestSchema(raw);
  return raw;
}

export function validateManifestSchema(raw: unknown): asserts raw is MirageSourceManifest {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('mirage-source.json must be a JSON object');
  }
  const obj = raw as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  const expectedKeys = [
    'copiedAssets',
    'factualDocs',
    'generatedDerivatives',
    'upstream',
    'verifiedOutboundPaths',
  ];
  if (JSON.stringify(keys) !== JSON.stringify(expectedKeys)) {
    throw new Error(`mirage-source.json top-level keys mismatch: got [${keys.join(', ')}]`);
  }

  const upstream = obj.upstream as Record<string, unknown>;
  if (
    !upstream ||
    typeof upstream.repository !== 'string' ||
    typeof upstream.version !== 'string' ||
    typeof upstream.commit !== 'string' ||
    !COMMIT_RE.test(upstream.commit)
  ) {
    throw new Error('Invalid upstream metadata in mirage-source.json');
  }

  const factualDocs = obj.factualDocs as Record<string, unknown>;
  if (!factualDocs || typeof factualDocs !== 'object') {
    throw new Error('Invalid factualDocs map in mirage-source.json');
  }
  for (const docPath of EXPECTED_FACTUAL_DOCS) {
    const digest = factualDocs[docPath];
    if (typeof digest !== 'string' || !SHA256_RE.test(digest)) {
      throw new Error(`Invalid or missing factualDocs digest for ${docPath}`);
    }
  }

  const copiedAssets = obj.copiedAssets as Record<string, unknown>;
  const expectedCopiedKeys = Object.keys(EXPECTED_COPIED_ASSETS).sort();
  if (
    !copiedAssets ||
    typeof copiedAssets !== 'object' ||
    Array.isArray(copiedAssets) ||
    JSON.stringify(Object.keys(copiedAssets).sort()) !== JSON.stringify(expectedCopiedKeys)
  ) {
    throw new Error('copiedAssets must contain the exact 11 expected SVG copy paths');
  }
  for (const [localPath, expectedUpstream] of Object.entries(EXPECTED_COPIED_ASSETS)) {
    const e = copiedAssets[localPath] as Record<string, unknown>;
    if (
      !e ||
      e.upstreamPath !== expectedUpstream ||
      typeof e.sha256 !== 'string' ||
      !SHA256_RE.test(e.sha256)
    ) {
      throw new Error(
        `Invalid copiedAssets entry for ${localPath}: expected upstreamPath=${expectedUpstream} and valid sha256`
      );
    }
  }

  const derivatives = obj.generatedDerivatives as Record<string, unknown>;
  const expectedDerivKeys = Object.keys(EXPECTED_DERIVATIVE_SPECS).sort();
  if (
    !derivatives ||
    typeof derivatives !== 'object' ||
    Array.isArray(derivatives) ||
    JSON.stringify(Object.keys(derivatives).sort()) !== JSON.stringify(expectedDerivKeys)
  ) {
    throw new Error('generatedDerivatives must contain the exact 5 expected web derivative paths');
  }
  for (const [localPath, spec] of Object.entries(EXPECTED_DERIVATIVE_SPECS)) {
    const e = derivatives[localPath] as Record<string, unknown>;
    if (
      !e ||
      e.sourcePath !== spec.sourcePath ||
      typeof e.sourceSha256 !== 'string' ||
      !SHA256_RE.test(e.sourceSha256) ||
      typeof e.outputSha256 !== 'string' ||
      !SHA256_RE.test(e.outputSha256) ||
      e.maxBytes !== spec.maxBytes
    ) {
      throw new Error(
        `Invalid generatedDerivatives entry for ${localPath}: expected sourcePath=${spec.sourcePath} and maxBytes=${spec.maxBytes}`
      );
    }
  }

  // Enforce single consistent source SHA-256 per upstream source across collections.
  const mirageSvgSha = (copiedAssets['src/assets/mirage.svg'] as { sha256: string }).sha256;
  const faviconSourceSha = (derivatives['public/favicon.svg'] as { sourceSha256: string }).sourceSha256;
  const appleIconSourceSha = (derivatives['public/apple-touch-icon.png'] as { sourceSha256: string }).sourceSha256;
  if (faviconSourceSha !== mirageSvgSha || appleIconSourceSha !== mirageSvgSha) {
    throw new Error(
      'Icon derivative sourceSha256 values must both match copiedAssets["src/assets/mirage.svg"].sha256'
    );
  }
  const bannerWebpSourceSha = (derivatives['src/assets/mirage-banner.webp'] as { sourceSha256: string }).sourceSha256;
  const bannerPngSourceSha = (derivatives['src/assets/mirage-banner.png'] as { sourceSha256: string }).sourceSha256;
  const ogSourceSha = (derivatives['public/og-image.png'] as { sourceSha256: string }).sourceSha256;
  if (bannerWebpSourceSha !== bannerPngSourceSha || bannerWebpSourceSha !== ogSourceSha) {
    throw new Error(
      'Banner derivative sourceSha256 values must match across mirage-banner.webp, mirage-banner.png, and public/og-image.png'
    );
  }

  const outbound = obj.verifiedOutboundPaths;
  if (!Array.isArray(outbound) || outbound.length === 0) {
    throw new Error('verifiedOutboundPaths must be a non-empty array');
  }
  for (const entry of outbound) {
    const e = entry as Record<string, unknown>;
    if (!e || typeof e.path !== 'string' || (e.type !== 'blob' && e.type !== 'tree')) {
      throw new Error(`Invalid verifiedOutboundPaths entry: ${JSON.stringify(entry)}`);
    }
  }
}

export function validateDerivativeFormat(localPath: string, buf: Buffer, maxBytes: number): void {
  if (buf.length === 0) {
    throw new Error(`Candidate derivative is empty: ${localPath}`);
  }
  if (buf.length > maxBytes) {
    throw new Error(`Derivative ${localPath} exceeds maxBytes (${buf.length} > ${maxBytes})`);
  }

  if (localPath.endsWith('.webp')) {
    if (
      buf.length < 12 ||
      buf.subarray(0, 4).toString('ascii') !== 'RIFF' ||
      buf.subarray(8, 12).toString('ascii') !== 'WEBP'
    ) {
      throw new Error(`Invalid WebP signature for ${localPath}`);
    }
    return;
  }

  if (localPath.endsWith('.png')) {
    const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    if (buf.length < 24 || !buf.subarray(0, 8).equals(pngSig)) {
      throw new Error(`Invalid PNG signature for ${localPath}`);
    }
    if (localPath === 'public/og-image.png') {
      const width = buf.readUInt32BE(16);
      const height = buf.readUInt32BE(20);
      if (width !== 1200 || height !== 630) {
        throw new Error(`public/og-image.png must be 1200x630, got ${width}x${height}`);
      }
    }
    if (localPath === 'public/apple-touch-icon.png') {
      const width = buf.readUInt32BE(16);
      const height = buf.readUInt32BE(20);
      if (width !== 180 || height !== 180) {
        throw new Error(`public/apple-touch-icon.png must be 180x180, got ${width}x${height}`);
      }
    }
    return;
  }

  if (localPath.endsWith('.svg')) {
    const text = buf.toString('utf8');
    if (!text.includes('<svg') || !text.includes('</svg>')) {
      throw new Error(`Invalid SVG markup for ${localPath}`);
    }
  }
}

export function checkSync(siteRoot: string): { ok: true; checkedFiles: number } {
  const manifest = readManifest(siteRoot);
  let checkedFiles = 0;

  for (const [localPath, entry] of Object.entries(manifest.copiedAssets)) {
    const fullPath = join(siteRoot, localPath);
    if (!existsSync(fullPath)) {
      throw new Error(`Missing copied asset: ${localPath}`);
    }
    const actual = sha256(readFileSync(fullPath));
    if (actual !== entry.sha256) {
      throw new Error(`SHA-256 mismatch for ${localPath}: expected ${entry.sha256}, got ${actual}`);
    }
    checkedFiles++;
  }

  for (const [localPath, entry] of Object.entries(manifest.generatedDerivatives)) {
    const fullPath = join(siteRoot, localPath);
    if (!existsSync(fullPath)) {
      throw new Error(`Missing generated derivative: ${localPath}`);
    }
    const buf = readFileSync(fullPath);
    validateDerivativeFormat(localPath, buf, entry.maxBytes);
    const actual = sha256(buf);
    if (actual !== entry.outputSha256) {
      throw new Error(`SHA-256 mismatch for ${localPath}: expected ${entry.outputSha256}, got ${actual}`);
    }
    checkedFiles++;
  }

  return { ok: true, checkedFiles };
}

export interface SyncOptions {
  siteRoot: string;
  sourceDir: string;
  derivativesDir?: string | null;
  ackFactualReconciled?: boolean;
}

export interface SyncResult {
  ok: true;
  previousCommit: string;
  newCommit: string;
  version: string;
  changedFactualDocs: string[];
  changedDerivatives: string[];
  copiedCount: number;
}

export function syncMirage(options: SyncOptions): SyncResult {
  const siteRoot = realpathSync(resolve(options.siteRoot));
  const sourceDir = realpathSync(resolve(options.sourceDir));
  const current = readManifest(siteRoot);

  // 1. Upstream checkout must be completely clean; read exclusively from committed HEAD.
  const upstreamStatus = git(sourceDir, ['status', '--porcelain']).toString('utf8').trim();
  if (upstreamStatus.length > 0) {
    throw new Error(`Upstream checkout is dirty (commit or clean before syncing):\n${upstreamStatus}`);
  }
  const commit = git(sourceDir, ['rev-parse', 'HEAD']).toString('utf8').trim();
  if (!COMMIT_RE.test(commit)) {
    throw new Error(`Invalid upstream HEAD commit SHA: ${commit}`);
  }

  // 2. Website repository synchronization-owned paths must be clean.
  const siteOwnedStatus = git(siteRoot, ['status', '--porcelain', '--', ...SYNC_OWNED_PATHS])
    .toString('utf8')
    .trim();
  if (siteOwnedStatus.length > 0) {
    throw new Error(`Website sync-owned paths have uncommitted changes:\n${siteOwnedStatus}`);
  }

  const readCommittedType = (upstreamPath: string): string => {
    try {
      return git(sourceDir, ['cat-file', '-t', `${commit}:${upstreamPath}`]).toString('utf8').trim();
    } catch {
      throw new Error(`Committed path missing from upstream ${commit}: ${upstreamPath}`);
    }
  };

  const readCommittedBlob = (upstreamPath: string): Buffer => {
    const objType = readCommittedType(upstreamPath);
    if (objType !== 'blob') {
      throw new Error(`Expected committed blob for ${upstreamPath} at ${commit}, got ${objType}`);
    }
    return git(sourceDir, ['show', `${commit}:${upstreamPath}`]);
  };

  // 3. Validate all 5 provenance keys against committed Git objects at HEAD.
  const pluginJson = JSON.parse(readCommittedBlob('mirage/plugin.json').toString('utf8')) as {
    version?: string;
  };
  if (typeof pluginJson.version !== 'string' || pluginJson.version.trim().length === 0) {
    throw new Error('Upstream mirage/plugin.json is missing a valid version');
  }
  const newVersion = pluginJson.version.trim();

  const nextFactualDocs: Record<string, string> = {};
  const changedFactualDocs: string[] = [];
  for (const docPath of EXPECTED_FACTUAL_DOCS) {
    const digest = sha256(readCommittedBlob(docPath));
    nextFactualDocs[docPath] = digest;
    if (digest !== current.factualDocs[docPath]) {
      changedFactualDocs.push(docPath);
    }
  }
  if (changedFactualDocs.length > 0 && !options.ackFactualReconciled) {
    throw new Error(
      `Upstream factual docs changed (${changedFactualDocs.join(', ')}). Reconcile website copy/commands and re-run with --ack-factual-reconciled.`
    );
  }

  const nextOutbound: OutboundEntry[] = [];
  for (const entry of current.verifiedOutboundPaths) {
    const objType = readCommittedType(entry.path);
    if (objType !== entry.type) {
      throw new Error(
        `Upstream outbound path type mismatch for ${entry.path} at ${commit}: expected ${entry.type}, got ${objType}`
      );
    }
    nextOutbound.push({ path: entry.path, type: entry.type });
  }
  nextOutbound.sort((a, b) => a.path.localeCompare(b.path));

  const stagingDir = mkdtempSync(join(tmpdir(), 'mirage-sync-stage-'));
  try {
    // Stage all 11 copied SVGs from committed Git objects.
    const nextCopiedAssets: Record<string, CopiedAssetEntry> = {};
    for (const [localPath, entry] of Object.entries(current.copiedAssets)) {
      const buf = readCommittedBlob(entry.upstreamPath);
      const stagedPath = join(stagingDir, localPath);
      mkdirSync(dirname(stagedPath), { recursive: true });
      writeFileSync(stagedPath, buf);
      nextCopiedAssets[localPath] = {
        upstreamPath: entry.upstreamPath,
        sha256: sha256(buf),
      };
    }

    // Check derivative sources and validate candidates from --derivatives-dir when changed.
    const changedDerivatives: string[] = [];
    const nextDerivatives: Record<string, DerivativeEntry> = {};
    let resolvedDerivDir: string | null = null;
    if (options.derivativesDir) {
      resolvedDerivDir = realpathSync(resolve(options.derivativesDir));
      if (resolvedDerivDir === siteRoot || isInside(siteRoot, resolvedDerivDir)) {
        throw new Error(`--derivatives-dir must be strictly outside website repo: ${resolvedDerivDir}`);
      }
    }

    for (const [localPath, entry] of Object.entries(current.generatedDerivatives)) {
      const sourceBuf = readCommittedBlob(entry.sourcePath);
      const newSourceSha = sha256(sourceBuf);
      const stagedPath = join(stagingDir, localPath);
      mkdirSync(dirname(stagedPath), { recursive: true });

      if (newSourceSha !== entry.sourceSha256) {
        changedDerivatives.push(localPath);
        if (!resolvedDerivDir) {
          throw new Error(
            `Derivative source changed for ${localPath} (${entry.sourcePath}). Pass --derivatives-dir <external-dir> with compliant regenerated candidate files.`
          );
        }
        const candidatePath = join(resolvedDerivDir, basename(localPath));
        if (!existsSync(candidatePath)) {
          throw new Error(`Missing candidate derivative file in --derivatives-dir: ${candidatePath}`);
        }
        const st = lstatSync(candidatePath);
        if (!st.isFile() || st.isSymbolicLink()) {
          throw new Error(`Candidate derivative must be a regular file: ${candidatePath}`);
        }
        const candidateBuf = readFileSync(candidatePath);
        validateDerivativeFormat(localPath, candidateBuf, entry.maxBytes);
        writeFileSync(stagedPath, candidateBuf);
        nextDerivatives[localPath] = {
          sourcePath: entry.sourcePath,
          sourceSha256: newSourceSha,
          outputSha256: sha256(candidateBuf),
          maxBytes: entry.maxBytes,
        };
      } else {
        const existingBuf = readFileSync(join(siteRoot, localPath));
        validateDerivativeFormat(localPath, existingBuf, entry.maxBytes);
        writeFileSync(stagedPath, existingBuf);
        nextDerivatives[localPath] = {
          sourcePath: entry.sourcePath,
          sourceSha256: entry.sourceSha256,
          outputSha256: sha256(existingBuf),
          maxBytes: entry.maxBytes,
        };
      }
    }

    const nextManifest: MirageSourceManifest = {
      upstream: {
        repository: current.upstream.repository,
        version: newVersion,
        commit,
      },
      factualDocs: nextFactualDocs,
      copiedAssets: nextCopiedAssets,
      generatedDerivatives: nextDerivatives,
      verifiedOutboundPaths: nextOutbound,
    };
    validateManifestSchema(nextManifest);

    // Promote staged files into place; write src/data/mirage-source.json last.
    for (const localPath of Object.keys(nextCopiedAssets)) {
      const dst = join(siteRoot, localPath);
      mkdirSync(dirname(dst), { recursive: true });
      copyFileSync(join(stagingDir, localPath), dst);
    }
    for (const localPath of changedDerivatives) {
      const dst = join(siteRoot, localPath);
      mkdirSync(dirname(dst), { recursive: true });
      copyFileSync(join(stagingDir, localPath), dst);
    }
    writeFileSync(
      join(siteRoot, 'src/data/mirage-source.json'),
      JSON.stringify(nextManifest, null, 2) + '\n'
    );

    return {
      ok: true,
      previousCommit: current.upstream.commit,
      newCommit: commit,
      version: newVersion,
      changedFactualDocs,
      changedDerivatives,
      copiedCount: Object.keys(nextCopiedAssets).length,
    };
  } finally {
    rmSync(stagingDir, { recursive: true, force: true });
  }
}

function parseArgs(argv: string[]): {
  check: boolean;
  source: string | null;
  derivativesDir: string | null;
  ackFactualReconciled: boolean;
} {
  let check = false;
  let source: string | null = null;
  let derivativesDir: string | null = null;
  let ackFactualReconciled = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--check') {
      check = true;
    } else if (arg === '--ack-factual-reconciled') {
      ackFactualReconciled = true;
    } else if (arg === '--source') {
      const val = argv[++i];
      if (!val) throw new Error('Missing value for --source');
      source = val;
    } else if (arg === '--derivatives-dir') {
      const val = argv[++i];
      if (!val) throw new Error('Missing value for --derivatives-dir');
      derivativesDir = val;
    } else {
      throw new Error(`Unknown flag: ${String(arg)}`);
    }
  }
  return { check, source, derivativesDir, ackFactualReconciled };
}

const isMain = import.meta.main;
if (isMain) {
  try {
    const args = parseArgs(process.argv.slice(2));
    const siteRoot = process.cwd();
    if (args.check) {
      const result = checkSync(siteRoot);
      process.stdout.write(JSON.stringify(result, null, 2) + '\n');
    } else {
      if (!args.source) {
        throw new Error('Pass --check or --source <local-mirage-checkout>');
      }
      const result = syncMirage({
        siteRoot,
        sourceDir: args.source,
        derivativesDir: args.derivativesDir,
        ackFactualReconciled: args.ackFactualReconciled,
      });
      process.stdout.write(JSON.stringify(result, null, 2) + '\n');
    }
  } catch (err) {
    process.stderr.write(`sync-mirage error: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  }
}
