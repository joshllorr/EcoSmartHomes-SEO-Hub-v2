import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { globalRegionalSeoMoatEngine } from '../src/logic/regionalSeoMoatEngine';

export interface SitemapEntry {
  path: string;
  changefreq:
    'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
  priority: string;
}

export const CORE_SITEMAP_ENTRIES: SitemapEntry[] = [
  { path: '/', changefreq: 'daily', priority: '1.0' },
  {
    path: '/heat-pump-costs-ireland',
    changefreq: 'weekly',
    priority: '0.9',
  },
  {
    path: '/solar-pv-grants-ireland',
    changefreq: 'weekly',
    priority: '0.9',
  },
  {
    path: '/attic-insulation-cost-dublin',
    changefreq: 'weekly',
    priority: '0.8',
  },
  { path: '/counties', changefreq: 'weekly', priority: '0.9' },
  { path: '/solar-pv', changefreq: 'weekly', priority: '0.9' },
  { path: '/limerick-v94', changefreq: 'weekly', priority: '0.9' },
  { path: '/ber-guide', changefreq: 'weekly', priority: '0.8' },
  { path: '/heat-pump-calculator', changefreq: 'weekly', priority: '0.8' },
  {
    path: '/blog/heat-pump-installation-guide',
    changefreq: 'monthly',
    priority: '0.6',
  },
  {
    path: '/blog/solar-pv-payback-estimator',
    changefreq: 'monthly',
    priority: '0.7',
  },
  { path: '/contact', changefreq: 'monthly', priority: '0.5' },
  { path: '/privacy-policy', changefreq: 'yearly', priority: '0.3' },
];

export function buildCoreSitemapXml(
  baseUrl = 'https://ecosmarthomes.ie',
  lastmod = new Date().toISOString().split('T')[0],
): string {
  const cleanBaseUrl = baseUrl.replace(/\/+$/, '');
  const urls = CORE_SITEMAP_ENTRIES.map((entry) => {
    const loc = `${cleanBaseUrl}${entry.path}`;
    return `  <url>
    <loc>${loc}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`;
  }).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset
  xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
  xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
</urlset>
`;
}

export interface GenerateSitemapsOptions {
  publicDir?: string;
  baseUrl?: string;
  lastmod?: string;
}

export function generateAllSitemaps(options: GenerateSitemapsOptions = {}) {
  const publicDir = options.publicDir ?? path.resolve('public');
  const cleanBaseUrl = (
    options.baseUrl ??
    process.env.SITEMAP_BASE_URL ??
    'https://ecosmarthomes.ie'
  ).replace(/\/+$/, '');
  const lastmod = options.lastmod ?? new Date().toISOString().split('T')[0];

  fs.mkdirSync(publicDir, { recursive: true });

  const coreXml = buildCoreSitemapXml(cleanBaseUrl, lastmod);
  const regionalXml = `${globalRegionalSeoMoatEngine.generateRegionalSitemapXml(cleanBaseUrl).trimEnd()}\n`;

  const corePath = path.join(publicDir, 'sitemap.xml');
  const regionalPath = path.join(publicDir, 'sitemap-regional.xml');

  fs.writeFileSync(corePath, coreXml, 'utf8');
  fs.writeFileSync(regionalPath, regionalXml, 'utf8');

  const regionalCount = (regionalXml.match(/<loc>/g) || []).length;

  return {
    corePath,
    regionalPath,
    coreCount: CORE_SITEMAP_ENTRIES.length,
    regionalCount,
  };
}

const isDirectExecution =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  const result = generateAllSitemaps();
  console.log(
    `✅ Generated ${result.corePath} (${result.coreCount} URLs) and ${result.regionalPath} (${result.regionalCount} URLs)`,
  );
}
