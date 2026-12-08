import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

import { findUnmappedFrontendRoutes } from '../../scripts/check-api-parity.mjs';
import {
  loadPersistedState,
  savePersistedState,
} from '../dashboard/suiteSyncHelper';

describe('Platform Health & Resilience Improvements', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('verifies 100% of frontend /api/* routes map to Vercel serverless handlers or rewrites', () => {
    const { totalChecked, unmapped } = findUnmappedFrontendRoutes(
      process.cwd(),
    );
    expect(totalChecked).toBeGreaterThanOrEqual(70);
    expect(unmapped).toEqual([]);
  });

  it('configures global HTTP security headers on /(.*) in vercel.json', () => {
    const vercel = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), 'vercel.json'), 'utf8'),
    ) as {
      headers?: Array<{
        source: string;
        headers: Array<{ key: string; value: string }>;
      }>;
    };

    const globalBlock = (vercel.headers || []).find(
      (h) => h.source === '/(.*)',
    );
    expect(globalBlock).toBeDefined();
    const headerKeys = (globalBlock?.headers || []).map((h) => h.key);
    expect(headerKeys).toContain('X-Content-Type-Options');
    expect(headerKeys).toContain('X-Frame-Options');
    expect(headerKeys).toContain('Referrer-Policy');
    expect(headerKeys).toContain('Permissions-Policy');
    expect(headerKeys).toContain('Strict-Transport-Security');
  });

  it('persists and restores operational dashboard state safely via localStorage', () => {
    const sample = { cycles: 128, updated: true };
    savePersistedState('test_key', sample);
    expect(
      loadPersistedState('test_key', { cycles: 0, updated: false }),
    ).toEqual(sample);

    window.localStorage.setItem('ecosmart_suite_v1:corrupt', '{not-json');
    expect(loadPersistedState('corrupt', { ok: true })).toEqual({ ok: true });
  });
});
