import fs from 'fs';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import dispatchHandler from '../../api/agents/dispatch';
import automationLogsHandler from '../../api/automation-logs';
import diagnosticsHandler from '../../api/diagnostics';
import driftReportHandler from '../../api/drift-report';
import mapsGroundingHandler from '../../api/energy/maps-grounding';
import healthHandler from '../../api/health';
import indexHandler from '../../api/index';
import pdfHandler from '../../api/pdf';
import pdfInsightsHandler from '../../api/pdf-insights';
import generateArticleHandler from '../../api/seo/generate-article';
import generateTitleMetaHandler from '../../api/seo/generate-title-meta';
import keywordResearchHandler from '../../api/seo/keyword-research';
import optimizeContentHandler from '../../api/seo/optimize-content';
import pushSchemaCmsHandler from '../../api/seo/push-schema-cms';
import reworkContentHandler from '../../api/seo/rework-content';
import scoutSiteHandler from '../../api/seo/scout-site';
import seoSerpAnalysisHandler from '../../api/seo/serp-analysis';
import serpAnalysisHandler from '../../api/serp-analysis';
import serpIntelligenceHandler from '../../api/serp-intelligence';
import systemHealthHandler from '../../api/system-health';

type MockReqOptions = {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
  url?: string;
  headers?: Record<string, string>;
};

function createMockReqRes(options: MockReqOptions = {}) {
  let statusCode = 200;
  let jsonBody: unknown = undefined;
  let textBody: unknown = undefined;
  const headers: Record<string, string> = {};

  const req = {
    method: options.method ?? 'GET',
    query: options.query ?? {},
    body: options.body,
    url: options.url ?? '/',
    headers: options.headers ?? {},
  };

  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(payload: unknown) {
      jsonBody = payload;
      return this;
    },
    send(payload: unknown) {
      textBody = payload;
      return this;
    },
    setHeader(name: string, value: string) {
      headers[name.toLowerCase()] = value;
      return this;
    },
    end() {
      return this;
    },
  };

  return {
    req: req as never,
    res: res as never,
    getStatus: () => statusCode,
    getJson: <T = Record<string, unknown>>() => jsonBody as T,
    getText: () => textBody as string,
    getHeaders: () => headers,
  };
}

function collectApiFiles(dir: string, baseDir = dir): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectApiFiles(full, baseDir));
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      results.push(path.relative(baseDir, full).replace(/\\/g, '/'));
    }
  }
  return results.sort();
}

const ENV_KEYS = [
  'WORKER_URL',
  'GEMINI_API_KEY',
  'VITE_GEMINI_API_KEY',
  'AI_KEY',
  'AI_BASE_URL',
] as const;

describe('Vercel Serverless API Handler Contracts', () => {
  const savedEnv: Partial<Record<(typeof ENV_KEYS)[number], string>> = {};

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (savedEnv[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = savedEnv[key];
      }
    }
  });

  it('covers every .ts handler file under api/', () => {
    const apiDir = path.resolve(process.cwd(), 'api');
    const diskFiles = collectApiFiles(apiDir);
    const coveredFiles = [
      'agents/dispatch.ts',
      'automation-logs.ts',
      'diagnostics.ts',
      'drift-report.ts',
      'energy/maps-grounding.ts',
      'health.ts',
      'index.ts',
      'pdf-insights.ts',
      'pdf.ts',
      'seo/generate-article.ts',
      'seo/generate-title-meta.ts',
      'seo/keyword-research.ts',
      'seo/optimize-content.ts',
      'seo/push-schema-cms.ts',
      'seo/rework-content.ts',
      'seo/scout-site.ts',
      'seo/serp-analysis.ts',
      'serp-analysis.ts',
      'serp-intelligence.ts',
      'system-health.ts',
    ].sort();

    expect(diskFiles).toEqual(coveredFiles);
  });

  it('GET /api returns gateway status', async () => {
    const { req, res, getStatus, getJson } = createMockReqRes({
      method: 'GET',
    });
    await indexHandler(req, res);
    expect(getStatus()).toBe(200);
    expect(getJson().ok).toBe(true);
    expect(Array.isArray(getJson().endpoints)).toBe(true);
  });

  it('GET /api/health returns dependency status', async () => {
    const { req, res, getStatus, getJson } = createMockReqRes({
      method: 'GET',
    });
    await healthHandler(req, res);
    expect(getStatus()).toBe(200);
    const body = getJson<{
      ok: boolean;
      dependencies: Record<string, boolean>;
    }>();
    expect(body.ok).toBe(true);
    expect(body.dependencies).toEqual({
      gemini: false,
      sentry: Boolean(process.env.SENTRY_DSN),
      freellmapi: false,
    });
  });

  it('GET /api/system-health returns operational status', async () => {
    const { req, res, getStatus, getJson } = createMockReqRes({
      method: 'GET',
    });
    await systemHealthHandler(req, res);
    expect(getStatus()).toBe(200);
    expect(getJson().ok).toBe(true);
    expect(getJson().status).toBe('operational');
  });

  it('GET /api/diagnostics returns diagnostics object', async () => {
    const { req, res, getStatus, getJson } = createMockReqRes({
      method: 'GET',
    });
    await diagnosticsHandler(req, res);
    expect(getStatus()).toBe(200);
    expect(getJson().ok).toBe(true);
    expect(getJson().diagnostics).toBeDefined();
  });

  it('GET /api/drift-report falls back cleanly when WORKER_URL is unset', async () => {
    const { req, res, getStatus, getJson } = createMockReqRes({
      method: 'GET',
    });
    await driftReportHandler(req, res);
    expect(getStatus()).toBe(200);
    expect(getJson().ok).toBe(true);
    expect(getJson().mode).toBe('standalone');
  });

  it('GET /api/automation-logs falls back cleanly when WORKER_URL is unset', async () => {
    const { req, res, getStatus, getJson } = createMockReqRes({
      method: 'GET',
    });
    await automationLogsHandler(req, res);
    expect(getStatus()).toBe(200);
    expect(getJson().ok).toBe(true);
    expect(getJson().mode).toBe('standalone');
    expect(Array.isArray(getJson().data)).toBe(true);
  });

  it('GET /api/serp-intelligence falls back cleanly when WORKER_URL is unset', async () => {
    const { req, res, getStatus, getJson } = createMockReqRes({
      method: 'GET',
      query: { keyword: 'heat pump ireland' },
    });
    await serpIntelligenceHandler(req, res);
    expect(getStatus()).toBe(200);
    expect(getJson().ok).toBe(true);
    expect(getJson().mode).toBe('standalone');
  });

  it('GET /api/serp-analysis falls back cleanly when WORKER_URL is unset', async () => {
    const { req, res, getStatus, getJson } = createMockReqRes({
      method: 'GET',
    });
    await serpAnalysisHandler(req, res);
    expect(getStatus()).toBe(200);
    expect(getJson().ok).toBe(true);
    expect(getJson().workerUrl).toBeNull();
  });

  it('GET /api/pdf returns HTML blueprint', async () => {
    const { req, res, getStatus, getText, getHeaders } = createMockReqRes({
      method: 'GET',
      query: { id: 'grant_2026_test' },
    });
    await pdfHandler(req, res);
    expect(getStatus()).toBe(200);
    expect(getHeaders()['content-type']).toContain('text/html');
    expect(getText()).toContain('SEAI AI Retrofit Blueprint 2026');
  });

  it('GET /api/pdf-insights returns grant and retrofit metrics', async () => {
    const grant = createMockReqRes({
      method: 'GET',
      url: '/api/grants/pdf-insights',
    });
    await pdfInsightsHandler(grant.req, grant.res);
    expect(grant.getStatus()).toBe(200);
    expect(grant.getJson().ok).toBe(true);
    expect(grant.getJson().pdfMetrics).toBeDefined();

    const retrofit = createMockReqRes({
      method: 'GET',
      url: '/api/retrofit/pdf-insights',
      query: { type: 'retrofit' },
    });
    await pdfInsightsHandler(retrofit.req, retrofit.res);
    expect(retrofit.getStatus()).toBe(200);
    expect(retrofit.getJson().ok).toBe(true);
    expect(retrofit.getJson().metrics).toBeDefined();
  });

  it('GET & POST /api/agents/dispatch handles squad/job dispatch and rejects DELETE', async () => {
    const getCall = createMockReqRes({ method: 'GET' });
    await dispatchHandler(getCall.req, getCall.res);
    expect(getCall.getStatus()).toBe(200);
    expect(getCall.getJson().ok).toBe(true);

    const postCall = createMockReqRes({
      method: 'POST',
      body: { presetId: 'seai_audit' },
    });
    await dispatchHandler(postCall.req, postCall.res);
    expect(postCall.getStatus()).toBe(200);
    expect(postCall.getJson().ok).toBe(true);

    const delCall = createMockReqRes({ method: 'DELETE' });
    await dispatchHandler(delCall.req, delCall.res);
    expect(delCall.getStatus()).toBe(405);
  });

  it('POST /api/energy/maps-grounding returns supplier sources', async () => {
    const { req, res, getStatus, getJson } = createMockReqRes({
      method: 'POST',
      body: { prompt: 'Solar PV installers Limerick V94' },
    });
    await mapsGroundingHandler(req, res);
    expect(getStatus()).toBe(200);
    expect(getJson().success).toBe(true);
  });

  it('POST /api/seo/generate-article generates article and rejects GET', async () => {
    const bad = createMockReqRes({ method: 'GET' });
    await generateArticleHandler(bad.req, bad.res);
    expect(bad.getStatus()).toBe(405);

    const ok = createMockReqRes({
      method: 'POST',
      body: { title: 'SEAI Heat Pump Grants 2026', keywords: ['SEAI'] },
    });
    await generateArticleHandler(ok.req, ok.res);
    expect(ok.getStatus()).toBe(200);
    expect(ok.getJson().success).toBe(true);
    expect(typeof ok.getJson().content).toBe('string');
  });

  it('POST /api/seo/generate-title-meta generates metadata and rejects DELETE', async () => {
    const bad = createMockReqRes({ method: 'DELETE' });
    await generateTitleMetaHandler(bad.req, bad.res);
    expect(bad.getStatus()).toBe(405);

    const ok = createMockReqRes({
      method: 'POST',
      body: { topic: 'Solar PV Grants Ireland' },
    });
    await generateTitleMetaHandler(ok.req, ok.res);
    expect(ok.getStatus()).toBe(200);
    expect(ok.getJson().success).toBe(true);
  });

  it('POST /api/seo/keyword-research returns keyword results and rejects GET', async () => {
    const bad = createMockReqRes({ method: 'GET' });
    await keywordResearchHandler(bad.req, bad.res);
    expect(bad.getStatus()).toBe(405);

    const ok = createMockReqRes({
      method: 'POST',
      body: { keyword: 'heat pump grants' },
    });
    await keywordResearchHandler(ok.req, ok.res);
    expect(ok.getStatus()).toBe(200);
    expect(ok.getJson().success).toBe(true);
    expect(Array.isArray(ok.getJson().results)).toBe(true);
  });

  it('POST /api/seo/optimize-content optimizes meta and rejects GET', async () => {
    const bad = createMockReqRes({ method: 'GET' });
    await optimizeContentHandler(bad.req, bad.res);
    expect(bad.getStatus()).toBe(405);

    const ok = createMockReqRes({
      method: 'POST',
      body: {
        actionType: 'meta',
        draft: { title: 'Attic Insulation Guide', content: 'Body text.' },
      },
    });
    await optimizeContentHandler(ok.req, ok.res);
    expect(ok.getStatus()).toBe(200);
    expect(ok.getJson().success).toBe(true);
  });

  it('GET /api/seo/push-schema-cms returns ok', async () => {
    const { req, res, getStatus, getJson } = createMockReqRes({
      method: 'GET',
    });
    await pushSchemaCmsHandler(req, res);
    expect(getStatus()).toBe(200);
    expect(getJson().ok).toBe(true);
  });

  it('POST /api/seo/rework-content reworks content and rejects GET', async () => {
    const bad = createMockReqRes({ method: 'GET' });
    await reworkContentHandler(bad.req, bad.res);
    expect(bad.getStatus()).toBe(405);

    const ok = createMockReqRes({
      method: 'POST',
      body: {
        title: 'Heat Pump Guide',
        originalContent: 'Heat pumps qualify for SEAI grants in Ireland.',
      },
    });
    await reworkContentHandler(ok.req, ok.res);
    expect(ok.getStatus()).toBe(200);
    expect(ok.getJson().success).toBe(true);
  });

  it('GET /api/seo/scout-site returns ok', async () => {
    const { req, res, getStatus, getJson } = createMockReqRes({
      method: 'GET',
    });
    await scoutSiteHandler(req, res);
    expect(getStatus()).toBe(200);
    expect(getJson().ok).toBe(true);
  });

  it('POST /api/seo/serp-analysis returns SERP report and rejects DELETE', async () => {
    const bad = createMockReqRes({ method: 'DELETE' });
    await seoSerpAnalysisHandler(bad.req, bad.res);
    expect(bad.getStatus()).toBe(405);

    const ok = createMockReqRes({
      method: 'POST',
      body: { keyword: 'SEAI heat pump grant Ireland' },
    });
    await seoSerpAnalysisHandler(ok.req, ok.res);
    expect(ok.getStatus()).toBe(200);
    expect(ok.getJson().ok).toBe(true);
    expect(ok.getJson().serp).toBeDefined();
  });
});
