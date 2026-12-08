import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

function walkFiles(dir, predicate, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, predicate, out);
    } else if (predicate(full)) {
      out.push(full);
    }
  }
  return out;
}

function normalizeRoutePattern(raw) {
  const withoutQuery = raw.split('?')[0];
  const withParam = withoutQuery.replace(/\$\{[^}]+\}/g, ':param');
  return withParam.replace(/\/+$/, '') || '/';
}

function compileVercelPattern(source) {
  const escaped = source
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/:[a-zA-Z0-9_]+\*/g, '.+')
    .replace(/:[a-zA-Z0-9_]+/g, '[^/]+');
  return new RegExp(`^${escaped}$`);
}

export function findUnmappedFrontendRoutes(rootDir = process.cwd()) {
  const srcDir = path.join(rootDir, 'src');
  const apiDir = path.join(rootDir, 'api');
  const vercelPath = path.join(rootDir, 'vercel.json');

  const srcFiles = walkFiles(
    srcDir,
    (f) =>
      /\.(ts|tsx)$/.test(f) &&
      !f.includes(`${path.sep}test${path.sep}`) &&
      !f.includes(`${path.sep}__tests__${path.sep}`) &&
      !/\.test\.(ts|tsx)$/.test(f),
  );

  const apiFiles = walkFiles(apiDir, (f) => /\.ts$/.test(f)).map((f) => {
    const rel = path
      .relative(apiDir, f)
      .replace(/\\/g, '/')
      .replace(/\.ts$/, '');
    return rel === 'index' ? '/api' : `/api/${rel}`;
  });

  const vercelConfig = JSON.parse(fs.readFileSync(vercelPath, 'utf8'));
  const rewriteMatchers = (vercelConfig.rewrites || [])
    .map((r) => String(r.source || ''))
    .filter((s) => s.startsWith('/api/'))
    .map(compileVercelPattern);

  const discovered = new Map();
  const routeRegex = /['"`](\/api\/[a-zA-Z0-9/_${}.-]+)['"`]/g;

  for (const file of srcFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const lines = content.split(/\r?\n/);
    lines.forEach((line, idx) => {
      let match;
      while ((match = routeRegex.exec(line)) !== null) {
        const route = normalizeRoutePattern(match[1]);
        if (route === '/api' || route.endsWith('/')) continue;
        if (!discovered.has(route)) {
          discovered.set(
            route,
            `${path.relative(rootDir, file).replace(/\\/g, '/')}:${idx + 1}`,
          );
        }
      }
      routeRegex.lastIndex = 0;
    });
  }

  const unmapped = [];
  for (const [route, location] of discovered.entries()) {
    const matchesFile = apiFiles.some((apiRoute) => apiRoute === route);
    const matchesRewrite = rewriteMatchers.some((re) => re.test(route));
    if (!matchesFile && !matchesRewrite) {
      unmapped.push({ route, location });
    }
  }

  return {
    totalChecked: discovered.size,
    unmapped,
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  const { totalChecked, unmapped } = findUnmappedFrontendRoutes(process.cwd());
  if (unmapped.length > 0) {
    console.error(
      `❌ Found ${unmapped.length} unmapped frontend /api/* route(s):`,
    );
    for (const item of unmapped) {
      console.error(`  - ${item.route} (${item.location})`);
    }
    process.exit(1);
  }
  console.log(
    `✅ All ${totalChecked} frontend /api/* routes map cleanly to Vercel handlers or rewrites.`,
  );
}
