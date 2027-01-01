import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parse, type HTMLElement, type Node } from 'node-html-parser';
import { CLIENTS } from '../src/data/clients.ts';
import {
  ARCHITECTURE_FIGURES,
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
import { type MirageSourceManifest, validateManifestSchema } from './sync-mirage.ts';

export const REQUIRED_HOME_SECTIONS = [
  'opening-hero',
  'visual-proof',
  'client-switcher',
  'lifecycle-walkthrough',
  'architecture-snapshot',
  'explore-more',
] as const;

const REQUIRED_WORKFLOW_SUBJECTS = [
  'Investigation',
  'Shape',
  'Design',
  'Build & Debug',
  'Verification',
  'Multiple PRs',
  'Catch Up',
] as const;

export const HTML_ROUTES = new Map<string, string>([
  ['/', 'index.html'],
  ['/install', 'install/index.html'],
  ['/workflows', 'workflows/index.html'],
  ['/reference', 'reference/index.html'],
  ['/agents', 'agents/index.html'],
]);

export const ERROR_ROUTE = '404.html';

export const TEXT_ENDPOINTS = new Map<string, string>([
  ['/llms.txt', 'llms.txt'],
  ['/llms-full.txt', 'llms-full.txt'],
]);

function sha256(buf: Buffer): string {
  return createHash('sha256').update(buf).digest('hex');
}

function collectFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, out);
    } else {
      out.push(full);
    }
  }
  return out;
}

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) {
    throw new Error(msg);
  }
}

export interface CountWordsOptions {
  skipTags?: string[];
  skipAttrs?: string[];
}

function collectTextNodes(node: Node, out: string[], skipTags: Set<string>, skipAttrs: Set<string>): void {
  if (node.nodeType === 3) {
    const t = node.text.trim();
    if (t.length > 0) out.push(t);
    return;
  }
  if (node.nodeType !== 1) return;
  const el = node as HTMLElement;
  const tag = (el.rawTagName ?? '').toLowerCase();
  if (skipTags.has(tag)) return;
  for (const attr of skipAttrs) {
    if (el.hasAttribute(attr)) return;
  }
  for (const child of el.childNodes) {
    collectTextNodes(child, out, skipTags, skipAttrs);
  }
}

export function countWords(root: HTMLElement, options: CountWordsOptions = {}): number {
  const skipTags = new Set((options.skipTags ?? ['svg', 'script', 'style']).map((s) => s.toLowerCase()));
  const skipAttrs = new Set(options.skipAttrs ?? ['data-client-switcher', 'data-walkthrough']);
  const parts: string[] = [];
  collectTextNodes(root, parts, skipTags, skipAttrs);
  const joined = parts.join(' ');
  return joined.trim().length === 0 ? 0 : joined.trim().split(/\s+/).filter(Boolean).length;
}

function assertExactOne(root: HTMLElement, selector: string, label: string): HTMLElement {
  const matches = root.querySelectorAll(selector);
  assert(matches.length === 1, `Expected exactly 1 match for ${label} (${selector}), found ${matches.length}`);
  return matches[0]!;
}

export function validateHomeDoc(homeDoc: HTMLElement): {
  sections: string[];
  counts: {
    heroLead: number;
    visualProof: number;
    switcherIntro: number;
    walkthroughIntro: number;
    mainTotal: number;
  };
} {
  const foundSections = homeDoc
    .querySelectorAll('section[data-section]')
    .map((el) => el.getAttribute('data-section') ?? '');

  assert(
    foundSections.length === REQUIRED_HOME_SECTIONS.length &&
      REQUIRED_HOME_SECTIONS.every((name, idx) => foundSections[idx] === name),
    `Home sections mismatch: expected [${REQUIRED_HOME_SECTIONS.join(', ')}], got [${foundSections.join(', ')}]`
  );

  const heroLeadEl = assertExactOne(homeDoc, '[data-section="opening-hero"] .hero-lead', 'hero lead');
  const visualProofEl = assertExactOne(homeDoc, '[data-section="visual-proof"]', 'visual-proof section');
  const switcherIntroEl = assertExactOne(
    homeDoc,
    '[data-section="client-switcher"] .section-heading p',
    'client-switcher intro'
  );
  const walkthroughIntroEl = assertExactOne(
    homeDoc,
    '[data-section="lifecycle-walkthrough"] .section-heading p',
    'lifecycle-walkthrough intro'
  );
  const mainEl = assertExactOne(homeDoc, 'main', 'main landmark');

  const heroLead = countWords(heroLeadEl);
  const visualProof = countWords(visualProofEl, { skipTags: ['svg', 'h2', 'script', 'style'] });
  const switcherIntro = countWords(switcherIntroEl);
  const walkthroughIntro = countWords(walkthroughIntroEl);
  const mainTotal = countWords(mainEl);

  assert(heroLead >= 1 && heroLead <= 25, `Hero lead must be 1..25 words, got ${heroLead}`);
  assert(visualProof >= 1 && visualProof <= 35, `visual-proof prose must be 1..35 words, got ${visualProof}`);
  assert(switcherIntro >= 1 && switcherIntro <= 20, `client-switcher intro must be 1..20 words, got ${switcherIntro}`);
  assert(
    walkthroughIntro >= 1 && walkthroughIntro <= 20,
    `lifecycle-walkthrough intro must be 1..20 words, got ${walkthroughIntro}`
  );
  assert(mainTotal >= 1 && mainTotal <= 220, `Home <main> editorial words must be 1..220, got ${mainTotal}`);

  const arch = assertExactOne(homeDoc, '[data-section="architecture-snapshot"]', 'architecture-snapshot');
  const figureItems = arch.querySelectorAll('.facts-list > div');
  assert(
    figureItems.length === ARCHITECTURE_FIGURES.length,
    `architecture-snapshot expected ${ARCHITECTURE_FIGURES.length} figure pairs, found ${figureItems.length}`
  );
  for (let i = 0; i < ARCHITECTURE_FIGURES.length; i++) {
    const fig = ARCHITECTURE_FIGURES[i]!;
    const item = figureItems[i]!;
    const val = item.querySelector('.fact-value')?.text.trim();
    const label = item.querySelector('.fact-label')?.text.trim();
    assert(
      val === fig.value && label === fig.label,
      `architecture-snapshot figure #${i} mismatch: expected "${fig.value} / ${fig.label}", got "${val ?? ''} / ${label ?? ''}"`
    );
  }
  const archText = arch.text;
  assert(/draft prs/i.test(archText), 'architecture-snapshot missing human-gated Draft PRs disclosure');
  const isoLink = arch.querySelector('a[href="/reference#isolation-matrix"]');
  assert(isoLink, 'architecture-snapshot missing link to /reference#isolation-matrix');

  return {
    sections: foundSections,
    counts: { heroLead, visualProof, switcherIntro, walkthroughIntro, mainTotal },
  };
}

export function validateHtmlCspHygiene(doc: HTMLElement, route: string): void {
  const styles = doc.querySelectorAll('style');
  assert(styles.length === 0, `Forbidden <style> element detected on ${route}`);

  for (const el of doc.querySelectorAll('*')) {
    const attrs = el.attributes;
    for (const attrName of Object.keys(attrs)) {
      const lower = attrName.toLowerCase();
      assert(lower !== 'style', `Forbidden inline style attribute on <${el.rawTagName}> (${route})`);
      assert(!/^on[a-z]+$/.test(lower), `Forbidden inline event handler "${attrName}" on <${el.rawTagName}> (${route})`);
    }
  }

  for (const script of doc.querySelectorAll('script')) {
    const type = (script.getAttribute('type') ?? '').toLowerCase();
    const src = script.getAttribute('src');
    if (type === 'application/ld+json') {
      continue;
    }
    const validModuleSrc =
      typeof src === 'string' &&
      /^\/_astro\/[A-Za-z0-9._-]+\.js$/.test(src) &&
      !src.includes('..');
    assert(
      type === 'module' && validModuleSrc,
      `Forbidden inline or external <script> on ${route} (type="${type}", src="${src ?? ''}")`
    );
  }
}

function extractMarkdownUrls(markdown: string): Set<string> {
  const urls = new Set<string>();
  const linkRe = /\[[^\]]+\]\((https?:\/\/[^\s)]+)\)/g;
  for (const match of markdown.matchAll(linkRe)) {
    urls.add(match[1]!);
  }
  const bareRe = /(?:^|[\s(])(https?:\/\/[^\s)>]+)/gm;
  for (const match of markdown.matchAll(bareRe)) {
    urls.add(match[1]!);
  }
  return urls;
}

export function validateLlmsTxt(content: string, siteUrl: string, version: string, commit: string): void {
  assert(content.startsWith('# Mirage\n'), 'llms.txt must start with "# Mirage"');
  assert(content.includes(`v${version}`), `llms.txt missing version v${version}`);
  assert(content.includes(commit), `llms.txt missing pinned commit ${commit}`);
  if (siteUrl !== 'https://mirage-site.pages.dev') {
    assert(!content.includes('mirage-site.pages.dev'), 'llms.txt contains stale mirage-site.pages.dev URL');
  }
  if (siteUrl !== DEFAULT_SITE_URL) {
    assert(!content.includes(DEFAULT_SITE_URL), `llms.txt contains hardcoded default ${DEFAULT_SITE_URL}`);
  }

  const urls = extractMarkdownUrls(content);
  for (const required of [
    `${siteUrl}/llms-full.txt`,
    `${siteUrl}/agents`,
    `${siteUrl}/`,
    `${siteUrl}/install`,
    `${siteUrl}/workflows`,
    `${siteUrl}/reference`,
    'https://github.com/Acrazie/mirage',
    'https://github.com/Acrazie/mirage/blob/main/docs/07-contributing.md',
    'https://github.com/Acrazie/mirage/blob/main/docs/08-verification.md',
    'https://github.com/Acrazie/mirage/blob/main/CHANGELOG.md',
    'https://github.com/Acrazie/mirage/blob/main/LICENSE',
  ]) {
    assert(urls.has(required), `llms.txt missing exact URL: ${required}`);
  }
}

function parseClientSections(content: string): Map<string, Map<string, string>> {
  const sections = new Map<string, Map<string, string>>();
  const headingRe = /^### (.+)$/gm;
  const matches = Array.from(content.matchAll(headingRe));
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i]!;
    const name = m[1]!.trim();
    const start = (m.index ?? 0) + m[0].length;
    const nextHeading = matches[i + 1]?.index;
    const nextH2 = content.indexOf('\n## ', start);
    let end = content.length;
    if (nextHeading !== undefined) end = Math.min(end, nextHeading);
    if (nextH2 !== -1) end = Math.min(end, nextH2);
    const block = content.slice(start, end);
    const fields = new Map<string, string>();
    for (const line of block.split('\n')) {
      const fm = /^- ([^:]+): (.*)$/.exec(line);
      if (fm) {
        fields.set(fm[1]!.trim(), fm[2]!.trim());
      }
    }
    sections.set(name, fields);
  }
  return sections;
}

export function validateLlmsFullTxt(content: string, siteUrl: string, version: string, commit: string): void {
  assert(content.startsWith('# Mirage'), 'llms-full.txt must start with "# Mirage"');
  assert(content.includes(`Version: ${version}`), `llms-full.txt missing Version: ${version}`);
  assert(content.includes(`Commit: ${commit}`), `llms-full.txt missing Commit: ${commit}`);
  if (siteUrl !== 'https://mirage-site.pages.dev') {
    assert(!content.includes('mirage-site.pages.dev'), 'llms-full.txt contains stale mirage-site.pages.dev URL');
  }
  if (siteUrl !== DEFAULT_SITE_URL) {
    assert(!content.includes(DEFAULT_SITE_URL), `llms-full.txt contains hardcoded default ${DEFAULT_SITE_URL}`);
  }

  const urls = extractMarkdownUrls(content);
  for (const required of [
    `${siteUrl}/`,
    `${siteUrl}/agents`,
    `${siteUrl}/reference#isolation-matrix`,
    `${siteUrl}/llms.txt`,
  ]) {
    assert(urls.has(required), `llms-full.txt missing exact URL: ${required}`);
  }

  const clientSections = parseClientSections(content);
  for (const client of CLIENTS) {
    const fields = clientSections.get(client.name);
    assert(fields, `llms-full.txt missing client section: ### ${client.name}`);
    const expectedFields: Array<[string, string]> = [
      ['Command prefix', client.commandPrefix],
      ['Manifest path', client.manifestPath],
      ['Install steps', client.installSteps],
      ['Install commands', client.installCommands.join(' ; ')],
      ['Update steps', client.updateSteps],
      ['Update commands', client.updateCommands.join(' ; ')],
      ['Verify command', client.verifyCommand],
      ['Notes', client.notes],
      ['Reviewer direct writes', client.directWrites],
      ['Reviewer external connectors', client.externalConnectors],
      ['Reviewer hooks/shell', client.hooksShell],
      ['Reviewer status', client.isolationStatus],
    ];
    for (const [label, expected] of expectedFields) {
      const actual = fields.get(label);
      assert(
        actual === expected,
        `llms-full.txt client "${client.name}" field "${label}" mismatch: expected "${expected}", got "${actual ?? '<missing>'}"`
      );
    }
  }

  for (const entry of PUBLIC_ENTRIES) {
    assert(content.includes(`- \`${entry.name}\`:`), `llms-full.txt missing public entry: ${entry.name}`);
  }
  for (const proc of INTERNAL_PROCEDURES) {
    assert(content.includes(`\`procedures/${proc}\``), `llms-full.txt missing procedure: ${proc}`);
  }
  for (const ref of ON_DEMAND_REFERENCES) {
    assert(content.includes(`\`references/${ref}\``), `llms-full.txt missing reference: ${ref}`);
  }
  for (const role of INDEPENDENT_ROLES) {
    assert(content.includes(`\`${role.path}\``), `llms-full.txt missing role: ${role.path}`);
  }
  for (const tool of NATIVE_TS_TOOLS) {
    assert(content.includes(`\`scripts/${tool}\``), `llms-full.txt missing tool: ${tool}`);
  }
  assert(content.includes(`\`scripts/${SHARED_INTERNAL_TOOL}\``), `llms-full.txt missing shared tool: ${SHARED_INTERNAL_TOOL}`);
  for (const b of CORE_BOUNDARIES) {
    assert(content.includes(`**${b.label}:**`), `llms-full.txt missing boundary: ${b.label}`);
  }
  assert(content.includes('gitlab'), 'llms-full.txt missing forge degraded mode details');
  for (const g of LOT_C_GUARDRAILS) {
    assert(content.includes(`**${g.label}:**`), `llms-full.txt missing Lot C guardrail: ${g.label}`);
  }
  for (const w of RETIRED_WORKFLOWS) {
    assert(content.includes(`\`${w}\``), `llms-full.txt missing retired workflow: ${w}`);
  }
}

export function validateSitemapXml(xml: string, siteUrl: string): void {
  const trimmed = xml.trim();
  const rootMatch =
    /^(?:<\?xml version="1\.0" encoding="UTF-8"\?>\s*)?<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">([\s\S]*)<\/urlset>$/.exec(
      trimmed
    );
  assert(rootMatch, 'sitemap.xml must be well-formed Sitemaps 0.9 XML with closed <urlset>');

  let inner = rootMatch[1]!.trim();
  const locs: string[] = [];
  const urlBlockRe = /^<url>\s*<loc>([^<]+)<\/loc>\s*<\/url>/;
  while (inner.length > 0) {
    const m = urlBlockRe.exec(inner);
    assert(m, `sitemap.xml contains malformed XML content near: ${inner.slice(0, 60)}`);
    const rawLoc = m[1]!.trim();
    const parsed = new URL(rawLoc);
    assert(
      !parsed.pathname.includes('/404'),
      `sitemap.xml must exclude 404 paths, got ${rawLoc}`
    );
    locs.push(rawLoc);
    inner = inner.slice(m[0].length).trim();
  }

  const expected = [`${siteUrl}/`, `${siteUrl}/install`, `${siteUrl}/workflows`, `${siteUrl}/reference`, `${siteUrl}/agents`];
  assert(locs.length === expected.length, `sitemap.xml expected ${expected.length} <loc> entries, got ${locs.length}`);
  assert(new Set(locs).size === expected.length, 'sitemap.xml contains duplicate <loc> entries');
  for (const url of expected) {
    assert(locs.includes(url), `sitemap.xml missing expected <loc>: ${url}`);
  }
}

export function validateManifestWebmanifest(raw: string, distDir: string): void {
  const data = JSON.parse(raw) as Record<string, unknown>;
  assert(data.name === 'Mirage', 'manifest.webmanifest name must be "Mirage"');
  assert(data.short_name === 'Mirage', 'manifest.webmanifest short_name must be "Mirage"');
  assert(data.start_url === '/', 'manifest.webmanifest start_url must be "/"');
  assert(data.display === 'browser', 'manifest.webmanifest display must be "browser"');
  assert(data.background_color === '#141416', 'manifest.webmanifest background_color must be "#141416"');
  assert(data.theme_color === '#141416', 'manifest.webmanifest theme_color must be "#141416"');

  const icons = data.icons as Array<Record<string, unknown>>;
  assert(Array.isArray(icons) && icons.length === 2, 'manifest.webmanifest must define exactly 2 icons');
  const expectedIcons = [
    { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' },
    { src: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
  ];
  for (const exp of expectedIcons) {
    const match = icons.find(
      (i) => i.src === exp.src && i.sizes === exp.sizes && i.type === exp.type
    );
    assert(match, `manifest.webmanifest missing expected icon descriptor: ${JSON.stringify(exp)}`);
    assert(existsSync(join(distDir, exp.src.slice(1))), `manifest.webmanifest icon missing from dist/: ${exp.src}`);
  }
}

function validateOutboundHref(href: string, manifest: MirageSourceManifest): void {
  if (href === 'https://github.com/Acrazie/mirage' || href === 'https://github.com/Acrazie/mirage-site') {
    return;
  }

  const match = /^https:\/\/github\.com\/Acrazie\/mirage\/(blob|tree)\/main\/([^#?]+)(#.*)?$/.exec(href);
  assert(match, `Disallowed or unverified external href: ${href}`);
  const refType = match[1] as 'blob' | 'tree';
  const repoPath = match[2]!;
  const found = manifest.verifiedOutboundPaths.find((e) => e.path === repoPath);
  assert(found, `External GitHub path not in verifiedOutboundPaths: ${repoPath} (${href})`);
  assert(
    found.type === refType,
    `External GitHub type mismatch for ${repoPath}: URL uses ${refType}/main/, manifest records ${found.type}`
  );
}

function validateSvgA11y(svg: HTMLElement, route: string, index: number): void {
  const titleEl = svg.querySelector('title');
  assert(titleEl && titleEl.text.trim().length > 0, `SVG #${index} on ${route} missing non-empty <title>`);
  const descEl = svg.querySelector('desc');
  assert(descEl && descEl.text.trim().length > 0, `SVG #${index} on ${route} missing non-empty <desc>`);

  const labelledBy = svg.getAttribute('aria-labelledby');
  assert(labelledBy && labelledBy.trim().length > 0, `SVG #${index} on ${route} missing aria-labelledby`);
  const ids = labelledBy.trim().split(/\s+/);
  for (const id of ids) {
    const target = svg.querySelector(`[id="${id}"]`);
    assert(target, `SVG #${index} on ${route} aria-labelledby references missing id="${id}"`);
  }
}

function validateLinks(
  doc: HTMLElement,
  route: string,
  routeIds: Map<string, Set<string>>,
  manifest: MirageSourceManifest
): void {
  for (const anchor of doc.querySelectorAll('a[href]')) {
    const href = anchor.getAttribute('href')!;
    assert(!href.startsWith('//'), `Protocol-relative link forbidden on ${route}: ${href}`);
    assert(!/^http:\/\//i.test(href), `Insecure http:// link forbidden on ${route}: ${href}`);
    assert(!/^javascript:/i.test(href), `javascript: link forbidden on ${route}: ${href}`);

    if (href.startsWith('https://')) {
      validateOutboundHref(href, manifest);
      continue;
    }

    if (href.startsWith('#')) {
      const frag = href.slice(1);
      const ids = routeIds.get(route);
      assert(ids && ids.has(frag), `Broken in-page fragment ${href} on ${route}`);
      continue;
    }

    if (href.startsWith('/')) {
      const hashIdx = href.indexOf('#');
      const pathPart = hashIdx === -1 ? href : href.slice(0, hashIdx);
      const fragPart = hashIdx === -1 ? undefined : href.slice(hashIdx + 1);

      if (TEXT_ENDPOINTS.has(pathPart)) {
        assert(fragPart === undefined, `Fragment forbidden on non-HTML text endpoint link ${href} (${route})`);
        continue;
      }

      assert(HTML_ROUTES.has(pathPart), `Invalid internal route on ${route}: ${href}`);
      if (fragPart !== undefined) {
        assert(
          routeIds.get(pathPart)!.has(fragPart),
          `Broken fragment ${href} on ${route} (target missing #${fragPart})`
        );
      }
      continue;
    }

    throw new Error(`Disallowed relative or unknown link form on ${route}: ${href}`);
  }
}

function runCheckSite(): void {
  const siteRoot = process.cwd();
  const distDir = resolve(siteRoot, 'dist');
  const siteUrl = (process.env.SITE_URL || DEFAULT_SITE_URL).replace(/\/+$/, '');
  assert(existsSync(distDir), `dist/ directory missing at ${distDir}`);

  const rawManifest = JSON.parse(readFileSync(join(siteRoot, 'src/data/mirage-source.json'), 'utf8')) as unknown;
  validateManifestSchema(rawManifest);
  const manifest = rawManifest;

  // Verify self-hosted font licenses exist in dist/fonts/.
  assert(existsSync(join(distDir, 'fonts/public-sans/OFL.txt')), 'Missing dist/fonts/public-sans/OFL.txt');
  assert(existsSync(join(distDir, 'fonts/jetbrains-mono/OFL.txt')), 'Missing dist/fonts/jetbrains-mono/OFL.txt');

  // Verify exact byte parity for all 3 public derivatives (favicon.svg, og-image.png, apple-touch-icon.png).
  for (const pubPath of ['public/favicon.svg', 'public/og-image.png', 'public/apple-touch-icon.png'] as const) {
    const rel = pubPath.replace(/^public\//, '');
    const srcBuf = readFileSync(join(siteRoot, pubPath));
    const dstPath = join(distDir, rel);
    assert(existsSync(dstPath), `Missing emitted asset: dist/${rel}`);
    const dstBuf = readFileSync(dstPath);
    const maxBytes = manifest.generatedDerivatives[pubPath]!.maxBytes;
    assert(dstBuf.length <= maxBytes, `dist/${rel} exceeds ${maxBytes} bytes (${dstBuf.length})`);
    assert(sha256(dstBuf) === sha256(srcBuf), `dist/${rel} SHA-256 differs from ${pubPath}`);
    if (pubPath === 'public/apple-touch-icon.png') {
      const w = dstBuf.readUInt32BE(16);
      const h = dstBuf.readUInt32BE(20);
      assert(w === 180 && h === 180, `dist/apple-touch-icon.png must be 180x180, got ${w}x${h}`);
    }
  }

  // Ensure the raw 4.4 MB banner is never emitted into dist/.
  const allDistFiles = collectFiles(distDir);
  for (const f of allDistFiles) {
    if (f.endsWith('.png') || f.endsWith('.webp')) {
      assert(statSync(f).size < 1_000_000, `Unexpected oversized image in dist/: ${f} (${statSync(f).size} B)`);
    }
  }

  // Load all 5 indexable HTML routes plus 404.html.
  const routeDocs = new Map<string, HTMLElement>();
  const routeIds = new Map<string, Set<string>>();
  for (const [route, relFile] of HTML_ROUTES.entries()) {
    const full = join(distDir, relFile);
    assert(existsSync(full), `Missing built route file: dist/${relFile}`);
    const doc = parse(readFileSync(full, 'utf8'));
    routeDocs.set(route, doc);
    const ids = new Set<string>();
    for (const el of doc.querySelectorAll('[id]')) {
      const id = el.getAttribute('id');
      if (id) ids.add(id);
    }
    routeIds.set(route, ids);
  }

  const errorFull = join(distDir, ERROR_ROUTE);
  assert(existsSync(errorFull), `Missing built error page: dist/${ERROR_ROUTE}`);
  const errorDoc = parse(readFileSync(errorFull, 'utf8'));
  const errorIds = new Set<string>();
  for (const el of errorDoc.querySelectorAll('[id]')) {
    const id = el.getAttribute('id');
    if (id) errorIds.add(id);
  }
  routeIds.set('/404', errorIds);

  // Verify discovery & agent text endpoints exist.
  for (const relFile of TEXT_ENDPOINTS.values()) {
    assert(existsSync(join(distDir, relFile)), `Missing text endpoint: dist/${relFile}`);
  }
  const robotsPath = join(distDir, 'robots.txt');
  const sitemapPath = join(distDir, 'sitemap.xml');
  const manifestPath = join(distDir, 'manifest.webmanifest');
  assert(existsSync(robotsPath), 'Missing dist/robots.txt');
  assert(existsSync(sitemapPath), 'Missing dist/sitemap.xml');
  assert(existsSync(manifestPath), 'Missing dist/manifest.webmanifest');

  // Validate robots.txt, sitemap.xml, manifest.webmanifest, llms.txt, llms-full.txt.
  const robotsTxt = readFileSync(robotsPath, 'utf8');
  assert(robotsTxt.includes('User-agent: *'), 'robots.txt missing User-agent: *');
  assert(robotsTxt.includes('Allow: /'), 'robots.txt missing Allow: /');
  assert(
    robotsTxt.includes(`Sitemap: ${siteUrl}/sitemap.xml`),
    `robots.txt missing Sitemap: ${siteUrl}/sitemap.xml`
  );

  validateSitemapXml(readFileSync(sitemapPath, 'utf8'), siteUrl);
  validateManifestWebmanifest(readFileSync(manifestPath, 'utf8'), distDir);
  validateLlmsTxt(
    readFileSync(join(distDir, 'llms.txt'), 'utf8'),
    siteUrl,
    manifest.upstream.version,
    manifest.upstream.commit
  );
  validateLlmsFullTxt(
    readFileSync(join(distDir, 'llms-full.txt'), 'utf8'),
    siteUrl,
    manifest.upstream.version,
    manifest.upstream.commit
  );

  // Validate each indexable HTML route.
  for (const [route, doc] of routeDocs.entries()) {
    const h1s = doc.querySelectorAll('h1');
    assert(h1s.length === 1, `Route ${route} must have exactly 1 <h1>, found ${h1s.length}`);

    const htmlText = doc.toString();
    assert(!/fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(htmlText), `External font CDN detected on ${route}`);

    assert(
      doc.querySelector('meta[name="theme-color"]')?.getAttribute('content') === '#141416',
      `Missing or wrong theme-color on ${route}`
    );
    assert(
      doc.querySelector('meta[name="robots"]')?.getAttribute('content') === 'index, follow',
      `Missing or wrong robots meta on ${route}`
    );
    assert(
      doc.querySelector('link[rel="apple-touch-icon"][sizes="180x180"]')?.getAttribute('href') ===
        '/apple-touch-icon.png',
      `Missing apple-touch-icon link on ${route}`
    );
    assert(
      doc.querySelector('link[rel="manifest"]')?.getAttribute('href') === '/manifest.webmanifest',
      `Missing manifest link on ${route}`
    );

    const expectedCanonical = route === '/' ? `${siteUrl}/` : `${siteUrl}${route}`;
    assert(
      doc.querySelector('link[rel="canonical"]')?.getAttribute('href') === expectedCanonical,
      `Canonical mismatch on ${route}`
    );
    assert(doc.querySelector('meta[property="og:type"]')?.getAttribute('content') === 'website', `og:type missing on ${route}`);
    assert(doc.querySelector('meta[property="og:site_name"]')?.getAttribute('content') === 'Mirage', `og:site_name missing on ${route}`);
    assert(doc.querySelector('meta[property="og:locale"]')?.getAttribute('content') === 'en_US', `og:locale missing on ${route}`);
    assert(doc.querySelector('meta[property="og:title"]')?.getAttribute('content'), `og:title missing on ${route}`);
    assert(doc.querySelector('meta[property="og:description"]')?.getAttribute('content'), `og:description missing on ${route}`);
    assert(doc.querySelector('meta[property="og:url"]')?.getAttribute('content') === expectedCanonical, `og:url mismatch on ${route}`);
    assert(doc.querySelector('meta[property="og:image"]')?.getAttribute('content') === `${siteUrl}/og-image.png`, `og:image mismatch on ${route}`);
    assert(doc.querySelector('meta[property="og:image:width"]')?.getAttribute('content') === '1200', `og:image:width mismatch on ${route}`);
    assert(doc.querySelector('meta[property="og:image:height"]')?.getAttribute('content') === '630', `og:image:height mismatch on ${route}`);
    assert(doc.querySelector('meta[property="og:image:alt"]')?.getAttribute('content'), `og:image:alt missing on ${route}`);

    assert(doc.querySelector('meta[name="twitter:card"]')?.getAttribute('content') === 'summary_large_image', `twitter:card mismatch on ${route}`);
    assert(doc.querySelector('meta[name="twitter:title"]')?.getAttribute('content'), `twitter:title missing on ${route}`);
    assert(doc.querySelector('meta[name="twitter:description"]')?.getAttribute('content'), `twitter:description missing on ${route}`);
    assert(doc.querySelector('meta[name="twitter:image"]')?.getAttribute('content') === `${siteUrl}/og-image.png`, `twitter:image mismatch on ${route}`);
    assert(doc.querySelector('meta[name="twitter:image:alt"]')?.getAttribute('content'), `twitter:image:alt missing on ${route}`);

    const ldScripts = doc.querySelectorAll('script[type="application/ld+json"]');
    assert(ldScripts.length === 1, `Expected exactly 1 JSON-LD block on ${route}, got ${ldScripts.length}`);
    const ldData = JSON.parse(ldScripts[0]!.text) as Record<string, unknown>;
    if (route === '/') {
      const graph = ldData['@graph'] as Array<Record<string, unknown>>;
      assert(Array.isArray(graph), 'Home JSON-LD must include @graph array');
      const website = graph.find((n) => n['@type'] === 'WebSite');
      const app = graph.find((n) => n['@type'] === 'SoftwareApplication');
      assert(website && website.url === `${siteUrl}/`, 'Home JSON-LD WebSite URL mismatch');
      assert(
        app && app.url === `${siteUrl}/` && app.softwareVersion === manifest.upstream.version,
        `Home JSON-LD SoftwareApplication URL/version mismatch (expected ${manifest.upstream.version})`
      );
    } else {
      assert(ldData['@type'] === 'BreadcrumbList', `${route} JSON-LD must be BreadcrumbList`);
      const items = ldData.itemListElement as Array<Record<string, unknown>>;
      assert(Array.isArray(items) && items.length === 2, `${route} BreadcrumbList must have 2 items`);
      assert(items[0]?.item === `${siteUrl}/`, `${route} BreadcrumbList item 1 must equal ${siteUrl}/`);
      assert(items[1]?.item === expectedCanonical, `${route} BreadcrumbList item 2 must equal ${expectedCanonical}`);
    }

    validateHtmlCspHygiene(doc, route);
    validateLinks(doc, route, routeIds, manifest);
    doc.querySelectorAll('svg').forEach((svg, idx) => validateSvgA11y(svg, route, idx));
  }

  // Validate dist/404.html.
  assert(errorDoc.querySelectorAll('h1').length === 1, '404.html must have exactly 1 <h1>');
  assert(
    errorDoc.querySelector('meta[name="robots"]')?.getAttribute('content') === 'noindex, nofollow',
    '404.html must declare robots=noindex, nofollow'
  );
  assert(!errorDoc.querySelector('link[rel="canonical"]'), '404.html must omit <link rel="canonical">');
  assert(!errorDoc.querySelector('meta[property="og:url"]'), '404.html must omit og:url');
  assert(errorDoc.querySelectorAll('script[type="application/ld+json"]').length === 0, '404.html must omit JSON-LD');
  validateHtmlCspHygiene(errorDoc, '/404');
  validateLinks(errorDoc, '/404', routeIds, manifest);
  const errorHrefs = errorDoc.querySelectorAll('a[href]').map((a) => a.getAttribute('href'));
  for (const r of HTML_ROUTES.keys()) {
    assert(errorHrefs.includes(r), `404.html missing recovery link to ${r}`);
  }

  // AC-11: Home page 6 sections & word-count caps.
  const homeDoc = routeDocs.get('/')!;
  const homeResult = validateHomeDoc(homeDoc);

  // AC-04: Both emitted banner derivatives exist in dist/, match src/assets/ SHA-256 verbatim, and are referenced by <picture> on /.
  const heroPic = homeDoc.querySelector('[data-section="opening-hero"] picture');
  assert(heroPic, 'Home opening-hero missing <picture>');
  const webpSrc = heroPic.querySelector('source[type="image/webp"]')?.getAttribute('srcset');
  const pngSrc = heroPic.querySelector('img')?.getAttribute('src');
  assert(webpSrc && webpSrc.startsWith('/'), `Invalid hero WebP srcset: ${webpSrc}`);
  assert(pngSrc && pngSrc.startsWith('/'), `Invalid hero PNG src: ${pngSrc}`);

  const checkEmittedBanner = (urlPath: string, sourceRel: string, maxBytes: number): void => {
    const emittedPath = join(distDir, urlPath.slice(1));
    assert(existsSync(emittedPath), `Missing emitted banner file in dist/: ${urlPath}`);
    const emittedBuf = readFileSync(emittedPath);
    const sourceBuf = readFileSync(join(siteRoot, sourceRel));
    assert(emittedBuf.length <= maxBytes, `Emitted ${urlPath} exceeds ${maxBytes} B (${emittedBuf.length})`);
    assert(sha256(emittedBuf) === sha256(sourceBuf), `Emitted ${urlPath} SHA-256 differs from ${sourceRel}`);
  };
  checkEmittedBanner(webpSrc, 'src/assets/mirage-banner.webp', 256000);
  checkEmittedBanner(pngSrc, 'src/assets/mirage-banner.png', 358400);

  // Preserved subpage contracts.
  const wfText = routeDocs.get('/workflows')!.text;
  for (const subject of REQUIRED_WORKFLOW_SUBJECTS) {
    assert(wfText.includes(subject), `/workflows missing required subject: ${subject}`);
  }

  const installTroubleshoot = routeDocs.get('/install')!.querySelector('#troubleshooting');
  assert(installTroubleshoot, '/install missing #troubleshooting section');
  const tsText = installTroubleshoot.text.toLowerCase();
  assert(tsText.includes('duplicate'), '/install troubleshooting missing duplicate providers');
  assert(tsText.includes('setup'), '/install troubleshooting missing setup diagnostics');
  assert(tsText.includes('shape'), '/install troubleshooting missing shape');

  const refDoc = routeDocs.get('/reference')!;
  assert(refDoc.querySelector('#public-entries'), '/reference missing #public-entries');
  assert(refDoc.querySelector('#boundaries'), '/reference missing #boundaries');
  assert(refDoc.querySelector('#guardrails'), '/reference missing #guardrails');
  assert(refDoc.querySelector('#isolation-matrix'), '/reference missing #isolation-matrix');
  const refHrefs = refDoc.querySelectorAll('a[href]').map((a) => a.getAttribute('href'));
  for (const required of [
    'https://github.com/Acrazie/mirage/blob/main/docs/07-contributing.md',
    'https://github.com/Acrazie/mirage/blob/main/docs/08-verification.md',
    'https://github.com/Acrazie/mirage/blob/main/CHANGELOG.md',
  ]) {
    assert(refHrefs.includes(required), `/reference missing required outbound link: ${required}`);
  }

  // AC-12: /agents page displays SITE_URL-resolved copyable URLs.
  const agentsDoc = routeDocs.get('/agents')!;
  const agentsCopyTexts = agentsDoc.querySelectorAll('[data-copy-btn]').map((b) => b.getAttribute('data-copy-text'));
  assert(agentsCopyTexts.includes(`${siteUrl}/llms.txt`), `/agents missing copyable ${siteUrl}/llms.txt`);
  assert(agentsCopyTexts.includes(`${siteUrl}/llms-full.txt`), `/agents missing copyable ${siteUrl}/llms-full.txt`);

  process.stdout.write(
    JSON.stringify(
      {
        ok: true,
        siteUrl,
        htmlRoutesChecked: routeDocs.size,
        homeSections: homeResult.sections.length,
        homeWordCounts: homeResult.counts,
        bannerWebp: webpSrc,
        bannerPng: pngSrc,
      },
      null,
      2
    ) + '\n'
  );
}

if (import.meta.main) {
  try {
    runCheckSite();
  } catch (err) {
    process.stderr.write(`check-site error: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  }
}
