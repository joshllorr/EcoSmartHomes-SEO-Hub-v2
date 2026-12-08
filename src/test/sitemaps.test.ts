import * as cheerio from 'cheerio';
import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

import {
  buildCoreSitemapXml,
  CORE_SITEMAP_ENTRIES,
} from '../../scripts/generate-sitemaps';
import { IRISH_COUNTIES_DATA } from '../data/irishCountiesData';

describe('Sitemaps Generation & Integrity', () => {
  it('builds core sitemap XML with all expected entries and zero duplicates', () => {
    const xml = buildCoreSitemapXml('https://ecosmarthomes.ie', '2026-12-08');
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);

    const $ = cheerio.load(xml, { xmlMode: true });
    const locs = $('urlset > url > loc')
      .map((_, el) => $(el).text().trim())
      .get();

    expect(locs).toHaveLength(CORE_SITEMAP_ENTRIES.length);
    expect(new Set(locs).size).toBe(locs.length);
    expect(locs).toContain('https://ecosmarthomes.ie/');
    expect(locs).toContain('https://ecosmarthomes.ie/solar-pv');
    expect(locs).toContain('https://ecosmarthomes.ie/limerick-v94');
    expect(locs).toContain('https://ecosmarthomes.ie/ber-guide');
    expect(locs).toContain('https://ecosmarthomes.ie/heat-pump-calculator');

    const lastmods = $('urlset > url > lastmod')
      .map((_, el) => $(el).text().trim())
      .get();
    expect(lastmods.every((d) => d === '2026-12-08')).toBe(true);
  });

  it('has valid generated public/sitemap.xml, public/sitemap-regional.xml, and public/robots.txt', () => {
    const publicDir = path.resolve(process.cwd(), 'public');
    const coreXml = fs.readFileSync(
      path.join(publicDir, 'sitemap.xml'),
      'utf8',
    );
    const regionalXml = fs.readFileSync(
      path.join(publicDir, 'sitemap-regional.xml'),
      'utf8',
    );
    const robotsTxt = fs.readFileSync(
      path.join(publicDir, 'robots.txt'),
      'utf8',
    );

    const $core = cheerio.load(coreXml, { xmlMode: true });
    const coreLocs = $core('urlset > url > loc')
      .map((_, el) => $core(el).text().trim())
      .get();
    expect(coreLocs.length).toBeGreaterThanOrEqual(8);
    expect(new Set(coreLocs).size).toBe(coreLocs.length);

    const $regional = cheerio.load(regionalXml, { xmlMode: true });
    const regionalLocs = $regional('urlset > url > loc')
      .map((_, el) => $regional(el).text().trim())
      .get();
    expect(regionalLocs).toHaveLength(IRISH_COUNTIES_DATA.length);
    expect(regionalLocs).toHaveLength(26);
    for (const county of IRISH_COUNTIES_DATA) {
      expect(regionalLocs).toContain(
        `https://ecosmarthomes.ie/counties/${county.slug}`,
      );
    }

    expect(robotsTxt).toContain('https://ecosmarthomes.ie/sitemap.xml');
    expect(robotsTxt).toContain(
      'https://ecosmarthomes.ie/sitemap-regional.xml',
    );
  });
});
