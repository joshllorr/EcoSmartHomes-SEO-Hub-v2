import * as cheerio from 'cheerio';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

const TARGET_ROUTES = [
  '/',
  '/solar-pv',
  '/limerick-v94',
  '/ber-guide',
  '/heat-pump-calculator',
];

function parseArgs(argv) {
  const opts = {
    url:
      process.env.SEO_AUDIT_URL || 'https://ecosmarthomes-seo-hub.vercel.app',
    markdownSummary: null,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--url' && argv[i + 1]) {
      opts.url = argv[++i];
    } else if (arg.startsWith('--url=')) {
      opts.url = arg.slice('--url='.length);
    } else if (arg === '--markdown-summary' && argv[i + 1]) {
      opts.markdownSummary = argv[++i];
    } else if (arg.startsWith('--markdown-summary=')) {
      opts.markdownSummary = arg.slice('--markdown-summary='.length);
    }
  }

  opts.url = opts.url.replace(/\/+$/, '');
  return opts;
}

export function auditHtmlDocument(html, pagePath = '/') {
  const $ = cheerio.load(html);
  const errors = [];
  const warnings = [];

  const title = $('title').first().text().trim();
  if (!title) {
    errors.push(`${pagePath}: missing <title>`);
  } else if (title.length < 5) {
    warnings.push(`${pagePath}: <title> is very short (${title.length} chars)`);
  } else if (title.length > 70) {
    warnings.push(
      `${pagePath}: <title> exceeds 70 chars (${title.length} chars)`,
    );
  }

  const metaDescription = (
    $('meta[name="description"]').attr('content') || ''
  ).trim();
  if (!metaDescription) {
    errors.push(`${pagePath}: missing <meta name="description">`);
  } else if (metaDescription.length < 50 || metaDescription.length > 170) {
    warnings.push(
      `${pagePath}: meta description length ${metaDescription.length} outside 50–170 chars`,
    );
  }

  const ogTitle = ($('meta[property="og:title"]').attr('content') || '').trim();
  const ogDescription = (
    $('meta[property="og:description"]').attr('content') || ''
  ).trim();
  if (!ogTitle) {
    warnings.push(`${pagePath}: missing og:title`);
  }
  if (!ogDescription) {
    warnings.push(`${pagePath}: missing og:description`);
  }

  const canonical = ($('link[rel="canonical"]').attr('href') || '').trim();
  if (!canonical) {
    warnings.push(`${pagePath}: missing <link rel="canonical">`);
  }

  const jsonLdScripts = $('script[type="application/ld+json"]');
  const jsonLdTypes = [];

  jsonLdScripts.each((idx, el) => {
    const raw = ($(el).html() || '').trim();
    if (!raw) {
      errors.push(`${pagePath}: empty JSON-LD block #${idx + 1}`);
      return;
    }

    try {
      const parsed = JSON.parse(raw);
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        if (!item || typeof item !== 'object') {
          errors.push(
            `${pagePath}: JSON-LD block #${idx + 1} is not an object`,
          );
          continue;
        }
        if (!item['@context'] || !item['@type']) {
          errors.push(
            `${pagePath}: JSON-LD block #${idx + 1} missing @context or @type`,
          );
          continue;
        }
        jsonLdTypes.push(String(item['@type']));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`${pagePath}: malformed JSON-LD block #${idx + 1}: ${msg}`);
    }
  });

  const internalLinksSet = new Set();
  $('a[href]').each((_, el) => {
    const href = ($(el).attr('href') || '').trim();
    if (
      href.startsWith('/') &&
      !href.startsWith('//') &&
      !href.startsWith('/#')
    ) {
      internalLinksSet.add(href.split('#')[0]);
    }
  });

  return {
    pagePath,
    title,
    metaDescriptionLength: metaDescription.length,
    jsonLdCount: jsonLdScripts.length,
    jsonLdTypes,
    internalLinks: [...internalLinksSet],
    errors,
    warnings,
  };
}

async function fetchText(url) {
  const started = Date.now();
  const res = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  return {
    status: res.status,
    contentType: res.headers.get('content-type') || '',
    latencyMs: Date.now() - started,
    text,
  };
}

function buildMarkdown(baseUrl, routeRows, linkRows, infraRows) {
  const lines = [
    `### Weekly SEO & Structured-Data Audit — \`${baseUrl}\``,
    '',
    '| Route | Status | JSON-LD Blocks | Outcome | Notes |',
    '| --- | --- | --- | --- | --- |',
  ];

  for (const r of routeRows) {
    const icon =
      r.outcome === 'PASS'
        ? '✅ PASS'
        : r.outcome === 'WARN'
          ? '⚠️ WARN'
          : '❌ FAIL';
    lines.push(
      `| \`${r.route}\` | ${r.status} | ${r.jsonLd} | ${icon} | ${r.notes.replace(/\|/g, '\\|')} |`,
    );
  }

  lines.push(
    '',
    '| Check | Status | Outcome | Detail |',
    '| --- | --- | --- | --- |',
  );
  for (const r of [...infraRows, ...linkRows]) {
    const icon =
      r.outcome === 'PASS'
        ? '✅ PASS'
        : r.outcome === 'WARN'
          ? '⚠️ WARN'
          : '❌ FAIL';
    lines.push(
      `| \`${r.label}\` | ${r.status} | ${icon} | ${r.detail.replace(/\|/g, '\\|')} |`,
    );
  }

  return `${lines.join('\n')}\n`;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  console.log(`🔎 Running SEO & structured-data audit against ${opts.url}\n`);

  const routeRows = [];
  const discoveredLinks = new Set();
  let hardFailures = 0;

  for (const route of TARGET_ROUTES) {
    try {
      const resp = await fetchText(`${opts.url}${route}`);
      if (resp.status >= 400 || resp.status === 0) {
        hardFailures++;
        routeRows.push({
          route,
          status: resp.status,
          jsonLd: 0,
          outcome: 'FAIL',
          notes: `HTTP ${resp.status}`,
        });
        console.error(`❌ ${route} [${resp.status}]`);
        continue;
      }

      const audit = auditHtmlDocument(resp.text, route);
      for (const link of audit.internalLinks) {
        discoveredLinks.add(link);
      }

      if (audit.errors.length > 0) {
        hardFailures += audit.errors.length;
      }

      const outcome =
        audit.errors.length > 0
          ? 'FAIL'
          : audit.warnings.length > 0
            ? 'WARN'
            : 'PASS';
      const notes =
        audit.errors.length > 0
          ? audit.errors.join('; ')
          : audit.warnings.length > 0
            ? audit.warnings.join('; ')
            : `Title OK (${audit.title.length}c), ${audit.jsonLdTypes.join(', ')}`;

      routeRows.push({
        route,
        status: resp.status,
        jsonLd: audit.jsonLdCount,
        outcome,
        notes,
      });

      const icon = outcome === 'PASS' ? '✅' : outcome === 'WARN' ? '⚠️' : '❌';
      console.log(
        `${icon} ${route} [${resp.status}] (${resp.latencyMs}ms) — JSON-LD: ${audit.jsonLdCount} — ${notes}`,
      );
    } catch (err) {
      hardFailures++;
      const message = err instanceof Error ? err.message : String(err);
      routeRows.push({
        route,
        status: 0,
        jsonLd: 0,
        outcome: 'FAIL',
        notes: message,
      });
      console.error(`❌ ${route} [ERR] — ${message}`);
    }
  }

  const infraRows = [];
  for (const check of [
    { path: '/robots.txt', mustContain: 'Sitemap:' },
    { path: '/sitemap.xml', mustContain: '<urlset' },
  ]) {
    try {
      const resp = await fetchText(`${opts.url}${check.path}`);
      const ok = resp.status === 200 && resp.text.includes(check.mustContain);
      if (!ok) hardFailures++;
      infraRows.push({
        label: `GET ${check.path}`,
        status: resp.status,
        outcome: ok ? 'PASS' : 'FAIL',
        detail: ok ? 'OK' : `Missing ${check.mustContain} or non-200 status`,
      });
      console.log(`${ok ? '✅' : '❌'} GET ${check.path} [${resp.status}]`);
    } catch (err) {
      hardFailures++;
      const message = err instanceof Error ? err.message : String(err);
      infraRows.push({
        label: `GET ${check.path}`,
        status: 0,
        outcome: 'FAIL',
        detail: message,
      });
      console.error(`❌ GET ${check.path} [ERR] — ${message}`);
    }
  }

  const linkRows = [];
  const linksToCheck = [...discoveredLinks].slice(0, 25);
  for (const link of linksToCheck) {
    try {
      const resp = await fetchText(`${opts.url}${link}`);
      const ok = resp.status < 400;
      if (!ok) hardFailures++;
      linkRows.push({
        label: `Link ${link}`,
        status: resp.status,
        outcome: ok ? 'PASS' : 'FAIL',
        detail: ok ? 'Reachable' : `Broken link (HTTP ${resp.status})`,
      });
      console.log(`${ok ? '✅' : '❌'} Link ${link} [${resp.status}]`);
    } catch (err) {
      hardFailures++;
      const message = err instanceof Error ? err.message : String(err);
      linkRows.push({
        label: `Link ${link}`,
        status: 0,
        outcome: 'FAIL',
        detail: message,
      });
      console.error(`❌ Link ${link} [ERR] — ${message}`);
    }
  }

  if (opts.markdownSummary) {
    const outPath = path.resolve(opts.markdownSummary);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(
      outPath,
      buildMarkdown(opts.url, routeRows, linkRows, infraRows),
      'utf8',
    );
  }

  if (hardFailures > 0) {
    console.error(`\n❌ SEO audit failed with ${hardFailures} error(s).`);
    process.exit(1);
  }

  console.log('\n✅ SEO & structured-data audit completed with 0 errors.');
}

const isDirectExecution =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  main();
}
