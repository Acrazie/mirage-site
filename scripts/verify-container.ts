import { execFileSync } from 'node:child_process';
import { extname } from 'node:path';

const EXPECTED_CSP =
  "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; manifest-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'";
const EXPECTED_REFERRER = 'strict-origin-when-cross-origin';
const EXPECTED_PERMISSIONS =
  'accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()';
const CACHE_REVALIDATE = 'public, max-age=0, must-revalidate';
const CACHE_IMMUTABLE = 'public, max-age=31536000, immutable';

const ASTRO_MIME_BY_EXT = new Map<string, string[]>([
  ['.css', ['text/css']],
  ['.js', ['application/javascript', 'text/javascript']],
  ['.webp', ['image/webp']],
  ['.png', ['image/png']],
]);

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) {
    throw new Error(msg);
  }
}

function docker(args: string[]): string {
  return execFileSync('docker', args, { stdio: ['ignore', 'pipe', 'pipe'] })
    .toString('utf8')
    .trim();
}

function parseArgs(argv: string[]): { image: string; port: number } {
  let image = 'mirage-site-ci';
  let port = 18080;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--image') {
      const v = argv[++i];
      if (!v) throw new Error('Missing value for --image');
      image = v;
    } else if (arg === '--port') {
      const v = Number(argv[++i]);
      if (!Number.isInteger(v) || v <= 0 || v > 65535) {
        throw new Error(`Invalid port: ${String(v)}`);
      }
      port = v;
    } else {
      throw new Error(`Unknown flag: ${String(arg)}`);
    }
  }
  return { image, port };
}

function assertCommonSecurityHeaders(headers: Headers, path: string): void {
  assert(
    headers.get('content-security-policy') === EXPECTED_CSP,
    `${path}: CSP mismatch (${headers.get('content-security-policy')})`
  );
  assert(
    headers.get('referrer-policy') === EXPECTED_REFERRER,
    `${path}: Referrer-Policy mismatch (${headers.get('referrer-policy')})`
  );
  assert(
    headers.get('x-content-type-options') === 'nosniff',
    `${path}: X-Content-Type-Options mismatch (${headers.get('x-content-type-options')})`
  );
  assert(
    headers.get('x-frame-options') === 'DENY',
    `${path}: X-Frame-Options mismatch (${headers.get('x-frame-options')})`
  );
  assert(
    headers.get('permissions-policy') === EXPECTED_PERMISSIONS,
    `${path}: Permissions-Policy mismatch (${headers.get('permissions-policy')})`
  );
}

function assertMime(headers: Headers, path: string, allowedPrefixes: string[]): void {
  const ct = (headers.get('content-type') ?? '').toLowerCase();
  const base = ct.split(';')[0]!.trim();
  assert(
    allowedPrefixes.includes(base),
    `${path}: unexpected Content-Type "${ct}", expected one of [${allowedPrefixes.join(', ')}]`
  );
}

async function fetchNoRedirect(baseUrl: string, path: string): Promise<Response> {
  return fetch(`${baseUrl}${path}`, { redirect: 'manual' });
}

async function sleep(ms: number): Promise<void> {
  await new Promise((r) => setTimeout(r, ms));
}

async function run(): Promise<void> {
  const { image, port } = parseArgs(process.argv.slice(2));
  const containerName = `mirage-verify-${process.pid}-${Date.now()}`;
  const baseUrl = `http://127.0.0.1:${port}`;
  let started = false;

  try {
    docker(['run', '-d', '--name', containerName, '-p', `127.0.0.1:${port}:8080`, image]);
    started = true;

    // Class 1: Runtime checks (nginx -t, UID 101, Docker healthy status).
    docker(['exec', containerName, 'nginx', '-t']);
    const uid = docker(['exec', containerName, 'id', '-u']);
    assert(uid === '101', `Expected container UID 101, got ${uid}`);

    let health = 'starting';
    const deadline = Date.now() + 60_000;
    while (Date.now() < deadline) {
      health = docker(['inspect', '--format', '{{.State.Health.Status}}', containerName]);
      if (health === 'healthy') break;
      if (health === 'unhealthy') break;
      await sleep(1000);
    }
    assert(health === 'healthy', `Container failed to reach healthy status (last=${health})`);

    // Class 2: Five indexable HTML routes.
    const htmlRoutes = ['/', '/install', '/workflows', '/reference', '/agents'];
    for (const route of htmlRoutes) {
      const res = await fetchNoRedirect(baseUrl, route);
      assert(res.status === 200, `${route}: expected HTTP 200, got ${res.status}`);
      assertMime(res.headers, route, ['text/html']);
      assertCommonSecurityHeaders(res.headers, route);
      assert(res.headers.get('cache-control') === CACHE_REVALIDATE, `${route}: cache-control mismatch (${res.headers.get('cache-control')})`);
      assert(!res.headers.get('x-robots-tag'), `${route}: unexpected X-Robots-Tag (${res.headers.get('x-robots-tag')})`);
      await res.arrayBuffer();
    }

    // Class 3: Discovery endpoints.
    const discovery: Array<{ path: string; mimes: string[] }> = [
      { path: '/llms.txt', mimes: ['text/plain'] },
      { path: '/llms-full.txt', mimes: ['text/plain'] },
      { path: '/robots.txt', mimes: ['text/plain'] },
      { path: '/sitemap.xml', mimes: ['application/xml', 'text/xml'] },
      { path: '/manifest.webmanifest', mimes: ['application/manifest+json'] },
    ];
    for (const item of discovery) {
      const res = await fetchNoRedirect(baseUrl, item.path);
      assert(res.status === 200, `${item.path}: expected HTTP 200, got ${res.status}`);
      assertMime(res.headers, item.path, item.mimes);
      assertCommonSecurityHeaders(res.headers, item.path);
      assert(res.headers.get('cache-control') === CACHE_REVALIDATE, `${item.path}: cache-control mismatch`);
      assert(!res.headers.get('x-robots-tag'), `${item.path}: unexpected X-Robots-Tag`);
      await res.arrayBuffer();
    }

    // Class 4: Every regular file in /usr/share/nginx/html/_astro/ and every .woff2 in /usr/share/nginx/html/fonts/.
    const astroFilesRaw = docker(['exec', containerName, 'find', '/usr/share/nginx/html/_astro', '-type', 'f']);
    const astroFiles = astroFilesRaw.split('\n').filter(Boolean).sort();
    const seenExts = new Set<string>();
    for (const full of astroFiles) {
      const rel = full.replace('/usr/share/nginx/html', '');
      const ext = extname(rel).toLowerCase();
      const allowedMimes = ASTRO_MIME_BY_EXT.get(ext);
      assert(allowedMimes, `Unrecognized emitted asset extension in /_astro/: ${rel}`);
      seenExts.add(ext);
      const res = await fetchNoRedirect(baseUrl, rel);
      assert(res.status === 200, `${rel}: expected HTTP 200, got ${res.status}`);
      assertMime(res.headers, rel, allowedMimes);
      assertCommonSecurityHeaders(res.headers, rel);
      assert(res.headers.get('cache-control') === CACHE_IMMUTABLE, `${rel}: expected immutable cache, got ${res.headers.get('cache-control')}`);
      assert(!res.headers.get('x-robots-tag'), `${rel}: unexpected X-Robots-Tag`);
      await res.arrayBuffer();
    }
    for (const requiredExt of ['.css', '.js', '.webp', '.png']) {
      assert(seenExts.has(requiredExt), `Missing expected asset class ${requiredExt} under /_astro/`);
    }

    const woff2Raw = docker(['exec', containerName, 'find', '/usr/share/nginx/html/fonts', '-type', 'f', '-name', '*.woff2']);
    const woff2Files = woff2Raw.split('\n').filter(Boolean).sort();
    assert(woff2Files.length >= 2, `Expected at least 2 .woff2 fonts, found ${woff2Files.length}`);
    for (const full of woff2Files) {
      const rel = full.replace('/usr/share/nginx/html', '');
      const res = await fetchNoRedirect(baseUrl, rel);
      assert(res.status === 200, `${rel}: expected HTTP 200, got ${res.status}`);
      assertMime(res.headers, rel, ['font/woff2']);
      assertCommonSecurityHeaders(res.headers, rel);
      assert(res.headers.get('cache-control') === CACHE_IMMUTABLE, `${rel}: expected immutable cache`);
      assert(!res.headers.get('x-robots-tag'), `${rel}: unexpected X-Robots-Tag`);
      await res.arrayBuffer();
    }

    // Class 5: Unversioned font stylesheet, all OFL.txt licenses, and public icon/social images.
    const oflRaw = docker(['exec', containerName, 'find', '/usr/share/nginx/html/fonts', '-type', 'f', '-name', 'OFL.txt']);
    const oflPaths = oflRaw.split('\n').filter(Boolean).map((p) => p.replace('/usr/share/nginx/html', '')).sort();
    assert(oflPaths.includes('/fonts/public-sans/OFL.txt'), 'Missing /fonts/public-sans/OFL.txt in image');
    assert(oflPaths.includes('/fonts/jetbrains-mono/OFL.txt'), 'Missing /fonts/jetbrains-mono/OFL.txt in image');

    const revalidatedAssets: Array<{ path: string; mimes: string[] }> = [
      { path: '/fonts/font.css', mimes: ['text/css'] },
      ...oflPaths.map((path) => ({ path, mimes: ['text/plain'] })),
      { path: '/favicon.svg', mimes: ['image/svg+xml'] },
      { path: '/og-image.png', mimes: ['image/png'] },
      { path: '/apple-touch-icon.png', mimes: ['image/png'] },
    ];
    for (const item of revalidatedAssets) {
      const res = await fetchNoRedirect(baseUrl, item.path);
      assert(res.status === 200, `${item.path}: expected HTTP 200, got ${res.status}`);
      assertMime(res.headers, item.path, item.mimes);
      assertCommonSecurityHeaders(res.headers, item.path);
      assert(res.headers.get('cache-control') === CACHE_REVALIDATE, `${item.path}: cache-control mismatch (${res.headers.get('cache-control')})`);
      assert(!res.headers.get('x-robots-tag'), `${item.path}: unexpected X-Robots-Tag`);
      await res.arrayBuffer();
    }

    // Class 6: Custom 404 responses.
    for (const missingPath of ['/does-not-exist', '/404.html', '/_astro/missing.css', '/fonts/missing.woff2']) {
      const res = await fetchNoRedirect(baseUrl, missingPath);
      assert(res.status === 404, `${missingPath}: expected HTTP 404, got ${res.status}`);
      assertMime(res.headers, missingPath, ['text/html']);
      assertCommonSecurityHeaders(res.headers, missingPath);
      assert(res.headers.get('cache-control') === 'no-store', `${missingPath}: expected no-store, got ${res.headers.get('cache-control')}`);
      assert(res.headers.get('x-robots-tag') === 'noindex, nofollow', `${missingPath}: expected X-Robots-Tag noindex, nofollow`);
      const text = await res.text();
      assert(text.includes('Page not found'), `${missingPath}: missing custom 404 body`);
    }

    // Class 7: Health endpoint.
    {
      const res = await fetchNoRedirect(baseUrl, '/healthz');
      assert(res.status === 200, `/healthz: expected HTTP 200, got ${res.status}`);
      assertMime(res.headers, '/healthz', ['text/plain']);
      assert(res.headers.get('cache-control') === 'no-store', `/healthz: expected no-store`);
      assert(res.headers.get('x-robots-tag') === 'noindex, nofollow', `/healthz: expected X-Robots-Tag noindex, nofollow`);
      assert(res.headers.get('x-content-type-options') === 'nosniff', `/healthz: expected nosniff`);
      const body = (await res.text()).trim();
      assert(body === 'ok', `/healthz: expected body "ok", got "${body}"`);
    }

    process.stdout.write(
      JSON.stringify(
        {
          ok: true,
          image,
          health,
          astroAssetsChecked: astroFiles.length,
          woff2Checked: woff2Files.length,
          oflChecked: oflPaths.length,
        },
        null,
        2
      ) + '\n'
    );
  } finally {
    if (started) {
      try {
        docker(['rm', '-f', containerName]);
      } catch {
        // Ignore cleanup failure when container was already removed.
      }
    }
  }
}

run().catch((err) => {
  process.stderr.write(`verify-container error: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
