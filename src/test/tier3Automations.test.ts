import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

import { auditHtmlDocument } from '../../scripts/seo-audit.mjs';
import fingerprint from '../deployment/fingerprint.json';
import {
  formatSentryRelease,
  SENTRY_PROJECT_PREFIX,
} from '../utils/sentryRelease';

describe('Tier 3 Health Automations', () => {
  describe('formatSentryRelease', () => {
    it('falls back to deployment fingerprint version when input is empty or undefined', () => {
      expect(formatSentryRelease()).toBe(
        `${SENTRY_PROJECT_PREFIX}@${fingerprint.version}`,
      );
      expect(formatSentryRelease('   ')).toBe(
        `${SENTRY_PROJECT_PREFIX}@${fingerprint.version}`,
      );
    });

    it('prefixes raw commit SHAs or version stamps and preserves already-prefixed tags', () => {
      expect(formatSentryRelease('a4c723b')).toBe(
        `${SENTRY_PROJECT_PREFIX}@a4c723b`,
      );
      expect(formatSentryRelease(`${SENTRY_PROJECT_PREFIX}@2026.12.08`)).toBe(
        `${SENTRY_PROJECT_PREFIX}@2026.12.08`,
      );
    });
  });

  describe('auditHtmlDocument', () => {
    it('validates index.html metadata and all JSON-LD structured data blocks', () => {
      const indexHtml = fs.readFileSync(
        path.resolve(process.cwd(), 'index.html'),
        'utf8',
      );
      const result = auditHtmlDocument(indexHtml, '/');

      expect(result.errors).toEqual([]);
      expect(result.title).toBe('EcoSmartHomes SEO Hub');
      expect(result.metaDescriptionLength).toBeGreaterThan(50);
      expect(result.jsonLdCount).toBe(3);
      expect(result.jsonLdTypes).toEqual([
        'FAQPage',
        'LocalBusiness',
        'ProfessionalService',
      ]);
    });

    it('reports errors on missing title, meta description, and malformed JSON-LD', () => {
      const brokenHtml = `<!doctype html>
<html>
  <head>
    <script type="application/ld+json">{ bad json</script>
    <script type="application/ld+json">{"@type": "Thing"}</script>
  </head>
  <body><a href="/broken-path">Link</a></body>
</html>`;

      const result = auditHtmlDocument(brokenHtml, '/broken');

      expect(result.errors.length).toBeGreaterThanOrEqual(4);
      expect(result.errors.some((e) => e.includes('missing <title>'))).toBe(
        true,
      );
      expect(
        result.errors.some((e) =>
          e.includes('missing <meta name="description">'),
        ),
      ).toBe(true);
      expect(result.errors.some((e) => e.includes('malformed JSON-LD'))).toBe(
        true,
      );
      expect(
        result.errors.some((e) => e.includes('missing @context or @type')),
      ).toBe(true);
      expect(result.internalLinks).toEqual(['/broken-path']);
    });
  });
});
