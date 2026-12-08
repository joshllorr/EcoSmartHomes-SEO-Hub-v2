import fs from 'fs';
import path from 'path';

function parseArgs(argv) {
  const opts = {
    url:
      process.env.SMOKE_CHECK_URL || 'https://ecosmarthomes-seo-hub.vercel.app',
    strictDeps: process.env.STRICT_HEALTH_DEPS === 'true',
    markdownSummary: null,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--url' && argv[i + 1]) {
      opts.url = argv[++i];
    } else if (arg.startsWith('--url=')) {
      opts.url = arg.slice('--url='.length);
    } else if (arg === '--strict-deps') {
      opts.strictDeps = true;
    } else if (arg === '--markdown-summary' && argv[i + 1]) {
      opts.markdownSummary = argv[++i];
    } else if (arg.startsWith('--markdown-summary=')) {
      opts.markdownSummary = arg.slice('--markdown-summary='.length);
    }
  }

  opts.url = opts.url.replace(/\/+$/, '');
  return opts;
}

function isHtmlFallback(text) {
  const trimmed = text.trimStart().toLowerCase();
  return trimmed.startsWith('<!doctype html') || trimmed.startsWith('<html');
}

const CHECKS = [
  {
    name: 'GET /health',
    path: '/health',
    method: 'GET',
    expectedContentType: 'application/json',
    validate: ({ json }, ctx) => {
      if (!json || json.ok !== true) {
        return { ok: false, reason: 'Expected json.ok === true' };
      }
      const deps = json.dependencies || {};
      const missing = Object.entries(deps)
        .filter(([, enabled]) => enabled === false)
        .map(([key]) => key);
      if (missing.length > 0) {
        const msg = `Disabled dependencies: ${missing.join(', ')}`;
        if (ctx.strictDeps && deps.gemini === false) {
          return { ok: false, reason: msg };
        }
        return { ok: true, warning: msg };
      }
      return { ok: true };
    },
  },
  {
    name: 'GET /api/system-health',
    path: '/api/system-health',
    method: 'GET',
    expectedContentType: 'application/json',
    validate: ({ json }) =>
      json && json.ok === true
        ? { ok: true }
        : { ok: false, reason: 'Expected json.ok === true' },
  },
  {
    name: 'GET /api/diagnostics',
    path: '/api/diagnostics',
    method: 'GET',
    expectedContentType: 'application/json',
    validate: ({ json }) =>
      json && json.ok === true
        ? { ok: true }
        : { ok: false, reason: 'Expected json.ok === true' },
  },
  {
    name: 'GET /api',
    path: '/api',
    method: 'GET',
    expectedContentType: 'application/json',
    validate: ({ json }) =>
      json && json.ok === true
        ? { ok: true }
        : { ok: false, reason: 'Expected json.ok === true' },
  },
  {
    name: 'POST /api/energy/maps-grounding',
    path: '/api/energy/maps-grounding',
    method: 'POST',
    body: {
      prompt: 'SEAI registered heat pump contractors in Limerick V94',
      latitude: 52.6466,
      longitude: -8.5921,
    },
    expectedContentType: 'application/json',
    validate: ({ json }) =>
      json && json.success === true
        ? { ok: true }
        : { ok: false, reason: 'Expected json.success === true' },
  },
  {
    name: 'POST /api/seo/serp-analysis',
    path: '/api/seo/serp-analysis',
    method: 'POST',
    body: { keyword: 'SEAI heat pump grant Ireland' },
    expectedContentType: 'application/json',
    validate: ({ json }) =>
      json && json.ok !== false
        ? { ok: true }
        : { ok: false, reason: 'Expected json.ok !== false' },
  },
  {
    name: 'POST /api/seo/generate-title-meta',
    path: '/api/seo/generate-title-meta',
    method: 'POST',
    body: { topic: 'Solar PV Grants Ireland' },
    expectedContentType: 'application/json',
    validate: ({ json }) =>
      json && (json.success === true || Boolean(json.data))
        ? { ok: true }
        : { ok: false, reason: 'Expected metadata payload' },
  },
  {
    name: 'GET /robots.txt',
    path: '/robots.txt',
    method: 'GET',
    expectedContentType: 'text/plain',
    validate: ({ text }) => {
      if (isHtmlFallback(text)) {
        return {
          ok: false,
          reason: 'Received SPA HTML fallback instead of robots.txt',
        };
      }
      return text.includes('Sitemap:')
        ? { ok: true }
        : { ok: false, reason: 'Expected Sitemap: directive in robots.txt' };
    },
  },
  {
    name: 'GET /sitemap.xml',
    path: '/sitemap.xml',
    method: 'GET',
    expectedContentType: 'xml',
    validate: ({ text }) => {
      if (isHtmlFallback(text)) {
        return {
          ok: false,
          reason: 'Received SPA HTML fallback instead of XML',
        };
      }
      return text.includes('<urlset')
        ? { ok: true }
        : { ok: false, reason: 'Expected <urlset in sitemap.xml' };
    },
  },
  {
    name: 'GET /sitemap-regional.xml',
    path: '/sitemap-regional.xml',
    method: 'GET',
    expectedContentType: 'xml',
    warnOnly: true,
    validate: ({ text }) => {
      if (isHtmlFallback(text)) {
        return {
          ok: false,
          reason:
            'Returned SPA HTML fallback instead of XML (Tier 2 sitemap generation pending)',
        };
      }
      return text.includes('<urlset')
        ? { ok: true }
        : { ok: false, reason: 'Expected <urlset in sitemap-regional.xml' };
    },
  },
];

async function runCheck(baseUrl, check, ctx) {
  const url = `${baseUrl}${check.path}`;
  const started = Date.now();

  try {
    const init = {
      method: check.method,
      headers: {
        Accept: 'application/json, application/xml, text/plain, */*',
      },
      signal: AbortSignal.timeout(15000),
    };

    if (check.body !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(check.body);
    }

    const res = await fetch(url, init);
    const latencyMs = Date.now() - started;
    const contentType = res.headers.get('content-type') || '';
    const text = await res.text();

    let json = null;
    if (contentType.includes('application/json')) {
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
    }

    if (res.status !== 200) {
      return {
        name: check.name,
        status: res.status,
        contentType,
        latencyMs,
        outcome: check.warnOnly ? 'WARN' : 'FAIL',
        detail: `HTTP ${res.status} (expected 200)`,
      };
    }

    if (
      check.expectedContentType &&
      !contentType.toLowerCase().includes(check.expectedContentType)
    ) {
      return {
        name: check.name,
        status: res.status,
        contentType,
        latencyMs,
        outcome: check.warnOnly ? 'WARN' : 'FAIL',
        detail: `Content-Type "${contentType}" missing "${check.expectedContentType}"`,
      };
    }

    if (check.expectedContentType === 'application/json' && json === null) {
      return {
        name: check.name,
        status: res.status,
        contentType,
        latencyMs,
        outcome: check.warnOnly ? 'WARN' : 'FAIL',
        detail: 'Invalid JSON response body',
      };
    }

    const validation = check.validate({ res, text, json }, ctx);
    if (!validation.ok) {
      return {
        name: check.name,
        status: res.status,
        contentType,
        latencyMs,
        outcome: check.warnOnly ? 'WARN' : 'FAIL',
        detail: validation.reason,
      };
    }

    return {
      name: check.name,
      status: res.status,
      contentType,
      latencyMs,
      outcome: validation.warning ? 'WARN' : 'PASS',
      detail: validation.warning || 'OK',
    };
  } catch (err) {
    const latencyMs = Date.now() - started;
    const message = err instanceof Error ? err.message : String(err);
    return {
      name: check.name,
      status: 0,
      contentType: '-',
      latencyMs,
      outcome: check.warnOnly ? 'WARN' : 'FAIL',
      detail: message,
    };
  }
}

function buildMarkdown(baseUrl, results) {
  const lines = [
    `### Smoke Check Report — \`${baseUrl}\``,
    '',
    '| Endpoint | Outcome | Status | Content-Type | Latency | Detail |',
    '| --- | --- | --- | --- | --- | --- |',
  ];

  for (const r of results) {
    const icon =
      r.outcome === 'PASS'
        ? '✅ PASS'
        : r.outcome === 'WARN'
          ? '⚠️ WARN'
          : '❌ FAIL';
    const ct = r.contentType.split(';')[0] || '-';
    const safeDetail = String(r.detail).replace(/\|/g, '\\|');
    lines.push(
      `| \`${r.name}\` | ${icon} | ${r.status || 'ERR'} | \`${ct}\` | ${r.latencyMs}ms | ${safeDetail} |`,
    );
  }

  return lines.join('\n') + '\n';
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  console.log(`🩺 Running smoke checks against ${opts.url}\n`);

  const results = [];
  for (const check of CHECKS) {
    const result = await runCheck(opts.url, check, {
      strictDeps: opts.strictDeps,
    });
    results.push(result);

    const prefix =
      result.outcome === 'PASS'
        ? '✅'
        : result.outcome === 'WARN'
          ? '⚠️'
          : '❌';
    console.log(
      `${prefix} ${result.name} [${result.status || 'ERR'}] (${result.latencyMs}ms) — ${result.detail}`,
    );
  }

  if (opts.markdownSummary) {
    const outPath = path.resolve(opts.markdownSummary);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, buildMarkdown(opts.url, results), 'utf8');
  }

  const failures = results.filter((r) => r.outcome === 'FAIL');
  const warnings = results.filter((r) => r.outcome === 'WARN');

  console.log(
    `\nSummary: ${results.length - failures.length - warnings.length} passed, ${warnings.length} warnings, ${failures.length} failed.`,
  );

  if (failures.length > 0) {
    process.exit(1);
  }
}

main();
