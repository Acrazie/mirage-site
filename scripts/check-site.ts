import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parse, type HTMLElement } from 'node-html-parser';
import { type MirageSourceManifest, validateManifestSchema } from './sync-mirage.ts';

const REQUIRED_HOME_SECTIONS = [
  'opening-hero',
  'read-only-vs-spec-gated',
  'client-switcher',
  'lifecycle-walkthrough',
  'five-public-entries',
  'architecture-tooling',
  'host-limits-authority',
  'next-step',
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

const ALLOWED_ROUTES = new Map<string, string>([
  ['/', 'index.html'],
  ['/install', 'install/index.html'],
  ['/workflows', 'workflows/index.html'],
  ['/reference', 'reference/index.html'],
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

function runCheckSite(): void {
  const siteRoot = process.cwd();
  const distDir = resolve(siteRoot, 'dist');
  const siteUrl = (process.env.SITE_URL || 'https://mirage-site.pages.dev').replace(/\/+$/, '');
  assert(existsSync(distDir), `dist/ directory missing at ${distDir}`);

  const rawManifest = JSON.parse(readFileSync(join(siteRoot, 'src/data/mirage-source.json'), 'utf8')) as unknown;
  validateManifestSchema(rawManifest);
  const manifest = rawManifest;

  // Verify self-hosted font licenses exist in dist/fonts/.
  assert(existsSync(join(distDir, 'fonts/public-sans/OFL.txt')), 'Missing dist/fonts/public-sans/OFL.txt');
  assert(existsSync(join(distDir, 'fonts/jetbrains-mono/OFL.txt')), 'Missing dist/fonts/jetbrains-mono/OFL.txt');

  // Verify exact byte parity for public/favicon.svg and public/og-image.png.
  for (const pubPath of ['public/favicon.svg', 'public/og-image.png'] as const) {
    const rel = pubPath.replace(/^public\//, '');
    const srcBuf = readFileSync(join(siteRoot, pubPath));
    const dstPath = join(distDir, rel);
    assert(existsSync(dstPath), `Missing emitted asset: dist/${rel}`);
    const dstBuf = readFileSync(dstPath);
    const maxBytes = manifest.generatedDerivatives[pubPath]!.maxBytes;
    assert(dstBuf.length <= maxBytes, `dist/${rel} exceeds ${maxBytes} bytes (${dstBuf.length})`);
    assert(sha256(dstBuf) === sha256(srcBuf), `dist/${rel} SHA-256 differs from ${pubPath}`);
  }

  // Ensure the raw 4.4 MB banner is never emitted into dist/.
  const allDistFiles = collectFiles(distDir);
  for (const f of allDistFiles) {
    if (f.endsWith('.png') || f.endsWith('.webp')) {
      assert(statSync(f).size < 1_000_000, `Unexpected oversized image in dist/: ${f} (${statSync(f).size} B)`);
    }
  }

  // Load all 4 route HTML files and collect their id sets.
  const routeDocs = new Map<string, HTMLElement>();
  const routeIds = new Map<string, Set<string>>();
  for (const [route, relFile] of ALLOWED_ROUTES.entries()) {
    const full = join(distDir, relFile);
    assert(existsSync(full), `Missing built route file: dist/${relFile}`);
    const html = readFileSync(full, 'utf8');
    const doc = parse(html);
    routeDocs.set(route, doc);
    const ids = new Set<string>();
    for (const el of doc.querySelectorAll('[id]')) {
      const id = el.getAttribute('id');
      if (id) ids.add(id);
    }
    routeIds.set(route, ids);
  }

  // Validate each page's metadata, links, headings, fonts, and SVGs.
  for (const [route, doc] of routeDocs.entries()) {
    // Exactly one <h1>.
    const h1s = doc.querySelectorAll('h1');
    assert(h1s.length === 1, `Route ${route} must have exactly 1 <h1>, found ${h1s.length}`);

    // Zero external font CDN requests.
    const htmlText = doc.toString();
    assert(!/fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(htmlText), `External font CDN detected on ${route}`);

    // Metadata URLs must match SITE_URL + slashless route path (except root).
    const expectedCanonical = route === '/' ? `${siteUrl}/` : `${siteUrl}${route}`;
    const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute('href');
    assert(canonical === expectedCanonical, `Canonical mismatch on ${route}: expected ${expectedCanonical}, got ${canonical}`);

    const ogUrl = doc.querySelector('meta[property="og:url"]')?.getAttribute('content');
    assert(ogUrl === expectedCanonical, `og:url mismatch on ${route}: expected ${expectedCanonical}, got ${ogUrl}`);

    const ogImage = doc.querySelector('meta[property="og:image"]')?.getAttribute('content');
    assert(
      ogImage === `${siteUrl}/og-image.png`,
      `og:image mismatch on ${route}: expected ${siteUrl}/og-image.png, got ${ogImage}`
    );

    // Link validation across every <a href="...">.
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
        assert(routeIds.get(route)!.has(frag), `Broken in-page fragment ${href} on ${route}`);
        continue;
      }

      if (href.startsWith('/')) {
        const [pathPart, fragPart] = href.split('#');
        const targetRoute = pathPart!;
        assert(ALLOWED_ROUTES.has(targetRoute), `Invalid internal route on ${route}: ${href}`);
        if (fragPart) {
          assert(routeIds.get(targetRoute)!.has(fragPart), `Broken fragment ${href} on ${route} (target missing #${fragPart})`);
        }
        continue;
      }

      throw new Error(`Disallowed relative or unknown link form on ${route}: ${href}`);
    }

    // Validate all embedded diagram SVGs retain <title>, <desc>, and resolving aria-labelledby.
    const svgs = doc.querySelectorAll('svg');
    svgs.forEach((svg, idx) => validateSvgA11y(svg, route, idx));
  }

  // AC-02: Home page has all 8 named content sections.
  const homeDoc = routeDocs.get('/')!;
  const foundSections = homeDoc
    .querySelectorAll('section[data-section]')
    .map((el) => el.getAttribute('data-section'));
  assert(
    foundSections.length >= 8,
    `Home page must contain at least 8 named sections, found ${foundSections.length}`
  );
  for (const name of REQUIRED_HOME_SECTIONS) {
    assert(foundSections.includes(name), `Home page missing required section: ${name}`);
  }

  // AC-04: Both emitted banner derivatives exist in dist/, match src/assets/ SHA-256 verbatim, stay within budget, and are referenced by <picture> on /.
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
    assert(
      sha256(emittedBuf) === sha256(sourceBuf),
      `Emitted ${urlPath} SHA-256 differs from ${sourceRel}`
    );
  };
  checkEmittedBanner(webpSrc, 'src/assets/mirage-banner.webp', 256000);
  checkEmittedBanner(pngSrc, 'src/assets/mirage-banner.png', 358400);

  // AC-02: /workflows covers all 7 subjects.
  const wfText = routeDocs.get('/workflows')!.text;
  for (const subject of REQUIRED_WORKFLOW_SUBJECTS) {
    assert(wfText.includes(subject), `/workflows missing required subject: ${subject}`);
  }

  // AC-02: /install includes troubleshooting covering duplicate providers, setup diagnostics, and shape.
  const installDoc = routeDocs.get('/install')!;
  const installTroubleshoot = installDoc.querySelector('#troubleshooting');
  assert(installTroubleshoot, '/install missing #troubleshooting section');
  const tsText = installTroubleshoot.text.toLowerCase();
  assert(tsText.includes('duplicate'), '/install troubleshooting missing duplicate providers');
  assert(tsText.includes('setup'), '/install troubleshooting missing setup diagnostics');
  assert(tsText.includes('shape'), '/install troubleshooting missing shape');

  // AC-02: /reference completeness check.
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

  process.stdout.write(
    JSON.stringify(
      {
        ok: true,
        siteUrl,
        routesChecked: routeDocs.size,
        homeSections: foundSections.length,
        bannerWebp: webpSrc,
        bannerPng: pngSrc,
      },
      null,
      2
    ) + '\n'
  );
}

try {
  runCheckSite();
} catch (err) {
  process.stderr.write(`check-site error: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
}
