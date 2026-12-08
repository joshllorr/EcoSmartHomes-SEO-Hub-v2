import * as cheerio from 'cheerio';
import fs from 'fs';
import path from 'path';

const VALID_CHANGEFREQ = new Set([
  'always',
  'hourly',
  'daily',
  'weekly',
  'monthly',
  'yearly',
  'never',
]);

function validateRobotsTxt(robotsPath) {
  const errors = [];
  if (!fs.existsSync(robotsPath)) {
    return [`Missing ${robotsPath}`];
  }

  const content = fs.readFileSync(robotsPath, 'utf8');
  const requiredSitemaps = [
    'https://ecosmarthomes.ie/sitemap.xml',
    'https://ecosmarthomes.ie/sitemap-regional.xml',
  ];

  for (const url of requiredSitemaps) {
    if (!content.includes(url)) {
      errors.push(`robots.txt missing Sitemap reference: ${url}`);
    }
  }

  return errors;
}

function validateSitemapFile(filePath, options) {
  const errors = [];
  if (!fs.existsSync(filePath)) {
    return { errors: [`Missing ${filePath}`], count: 0 };
  }

  const xml = fs.readFileSync(filePath, 'utf8');
  const trimmed = xml.trimStart();
  const lower = trimmed.toLowerCase();

  if (!trimmed.startsWith('<?xml version="1.0" encoding="UTF-8"?>')) {
    errors.push(
      `${filePath}: must start with <?xml version="1.0" encoding="UTF-8"?>`,
    );
  }

  if (lower.includes('<!doctype html') || lower.includes('<html')) {
    errors.push(`${filePath}: contains HTML fallback markup`);
  }

  if (!xml.includes('<urlset') || !xml.includes('</urlset>')) {
    errors.push(`${filePath}: missing <urlset> root element`);
  }

  const $ = cheerio.load(xml, { xmlMode: true });
  const urlNodes = $('urlset > url');
  const seenLocs = new Set();

  urlNodes.each((index, el) => {
    const loc = $(el).children('loc').text().trim();
    const lastmod = $(el).children('lastmod').text().trim();
    const changefreq = $(el).children('changefreq').text().trim();
    const priorityRaw = $(el).children('priority').text().trim();

    if (!loc.startsWith('https://')) {
      errors.push(
        `${filePath} [url #${index + 1}]: <loc> must start with https:// (got "${loc}")`,
      );
    } else {
      try {
        new URL(loc);
      } catch {
        errors.push(`${filePath} [url #${index + 1}]: invalid URL "${loc}"`);
      }
    }

    if (seenLocs.has(loc)) {
      errors.push(`${filePath} [url #${index + 1}]: duplicate <loc> "${loc}"`);
    }
    seenLocs.add(loc);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(lastmod)) {
      errors.push(
        `${filePath} [url #${index + 1}]: invalid <lastmod> "${lastmod}" (expected YYYY-MM-DD)`,
      );
    }

    if (!VALID_CHANGEFREQ.has(changefreq)) {
      errors.push(
        `${filePath} [url #${index + 1}]: invalid <changefreq> "${changefreq}"`,
      );
    }

    const priority = Number(priorityRaw);
    if (
      priorityRaw === '' ||
      !Number.isFinite(priority) ||
      priority < 0 ||
      priority > 1
    ) {
      errors.push(
        `${filePath} [url #${index + 1}]: invalid <priority> "${priorityRaw}"`,
      );
    }

    if (options.requireCountyPath && !loc.includes('/counties/')) {
      errors.push(
        `${filePath} [url #${index + 1}]: regional <loc> must include /counties/ (got "${loc}")`,
      );
    }
  });

  const count = urlNodes.length;
  if (options.exactCount !== undefined && count !== options.exactCount) {
    errors.push(
      `${filePath}: expected exactly ${options.exactCount} <url> entries, found ${count}`,
    );
  }
  if (options.minCount !== undefined && count < options.minCount) {
    errors.push(
      `${filePath}: expected at least ${options.minCount} <url> entries, found ${count}`,
    );
  }

  return { errors, count };
}

function main() {
  const publicDir = path.resolve('public');
  const robotsPath = path.join(publicDir, 'robots.txt');
  const corePath = path.join(publicDir, 'sitemap.xml');
  const regionalPath = path.join(publicDir, 'sitemap-regional.xml');

  const allErrors = [];

  const robotsErrors = validateRobotsTxt(robotsPath);
  if (robotsErrors.length === 0) {
    console.log('✅ public/robots.txt valid');
  } else {
    allErrors.push(...robotsErrors);
    robotsErrors.forEach((e) => console.error(`❌ ${e}`));
  }

  const coreResult = validateSitemapFile(corePath, { minCount: 8 });
  if (coreResult.errors.length === 0) {
    console.log(`✅ public/sitemap.xml valid (${coreResult.count} URLs)`);
  } else {
    allErrors.push(...coreResult.errors);
    coreResult.errors.forEach((e) => console.error(`❌ ${e}`));
  }

  const regionalResult = validateSitemapFile(regionalPath, {
    exactCount: 26,
    requireCountyPath: true,
  });
  if (regionalResult.errors.length === 0) {
    console.log(
      `✅ public/sitemap-regional.xml valid (${regionalResult.count} URLs)`,
    );
  } else {
    allErrors.push(...regionalResult.errors);
    regionalResult.errors.forEach((e) => console.error(`❌ ${e}`));
  }

  if (allErrors.length > 0) {
    console.error(
      `\n❌ Sitemap validation failed with ${allErrors.length} error(s).`,
    );
    process.exit(1);
  }

  console.log('\n✅ All sitemaps and robots.txt validated cleanly.');
}

main();
