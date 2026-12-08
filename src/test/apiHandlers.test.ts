import fs from 'fs';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import dispatchHandler from '../../api/agents/dispatch';
import automationLogsHandler from '../../api/automation-logs';
import diagnosticsHandler from '../../api/diagnostics';
import driftReportHandler from '../../api/drift-report';
import mapsGroundingHandler from '../../api/energy/maps-grounding';
import forecastingHandler from '../../api/forecasting';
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
import suiteHandler from '../../api/suite';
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
      'forecasting.ts',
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
      'suite.ts',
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
    const retrofitMetrics = retrofit.getJson<{
      metrics: {
        totalPdfsGenerated: number;
        regionalDistribution: unknown[];
      };
    }>().metrics;
    expect(retrofitMetrics.totalPdfsGenerated).toBe(94);
    expect(Array.isArray(retrofitMetrics.regionalDistribution)).toBe(true);

    const grantRefresh = createMockReqRes({
      method: 'GET',
      url: '/api/grants/pdf-insights',
      query: { refresh: '2' },
    });
    await pdfInsightsHandler(grantRefresh.req, grantRefresh.res);
    expect(grantRefresh.getStatus()).toBe(200);
    const refreshedPdf = grantRefresh.getJson<{
      pdfMetrics: { totalGenerated: number; totalDownloaded: number };
    }>();
    expect(refreshedPdf.pdfMetrics.totalGenerated).toBe(144);
    expect(refreshedPdf.pdfMetrics.totalDownloaded).toBe(89);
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
    expect(ok.getJson().grounded).toBe(false);

    const insulation = createMockReqRes({
      method: 'POST',
      body: { keyword: 'attic insulation grant application process 2026' },
    });
    await seoSerpAnalysisHandler(insulation.req, insulation.res);
    expect(insulation.getStatus()).toBe(200);
    expect(
      (insulation.getJson().serp as { difficulty: number }).difficulty,
    ).toBe(31);

    const limerickGrants = createMockReqRes({
      method: 'POST',
      body: { keyword: 'SEAI grants Limerick V94' },
    });
    await seoSerpAnalysisHandler(limerickGrants.req, limerickGrants.res);
    expect(limerickGrants.getStatus()).toBe(200);
    expect(
      (limerickGrants.getJson().serp as { difficulty: number }).difficulty,
    ).toBe(29);
  });

  it('GET & POST /api/forecasting scales by horizon, recalibrates on rerun, and rejects DELETE', async () => {
    const bad = createMockReqRes({ method: 'DELETE' });
    await forecastingHandler(bad.req, bad.res);
    expect(bad.getStatus()).toBe(405);

    const sixMo = createMockReqRes({
      method: 'GET',
      query: { months: '6' },
    });
    await forecastingHandler(sixMo.req, sixMo.res);
    expect(sixMo.getStatus()).toBe(200);
    expect(sixMo.getJson().horizonMonths).toBe(6);

    const twelveMo = createMockReqRes({
      method: 'GET',
      query: { months: '12' },
    });
    await forecastingHandler(twelveMo.req, twelveMo.res);
    expect(twelveMo.getStatus()).toBe(200);
    expect(twelveMo.getJson().horizonMonths).toBe(12);
    expect(
      Number(twelveMo.getJson().carbonOffsetForecastTonnes),
    ).toBeGreaterThan(Number(sixMo.getJson().carbonOffsetForecastTonnes));

    const rerun = createMockReqRes({
      method: 'POST',
      body: { months: 12, rerun: true, runCount: 2 },
    });
    await forecastingHandler(rerun.req, rerun.res);
    expect(rerun.getStatus()).toBe(200);
    expect(rerun.getJson().recalibrated).toBe(true);
    expect(rerun.getJson().runCount).toBe(2);
    expect(rerun.getJson().carbonOffsetForecastTonnes).not.toBe(
      twelveMo.getJson().carbonOffsetForecastTonnes,
    );
  });

  it('GET & POST /api/suite handles all Phase 30–40 routes, mutations, 405, and 404', async () => {
    const getRoutes: Array<[string, (json: Record<string, unknown>) => void]> =
      [
        [
          'grants-submissions',
          (j) => expect(Array.isArray(j.submissions)).toBe(true),
        ],
        ['grants-insights', (j) => expect(j.metrics).toBeDefined()],
        ['postinstall', (j) => expect(Array.isArray(j.records)).toBe(true)],
        ['journey', (j) => expect(j.record).toBeDefined()],
        ['journey-insights', (j) => expect(j.metrics).toBeDefined()],
        [
          'contractors-scores',
          (j) => expect(Array.isArray(j.records)).toBe(true),
        ],
        ['contractors-insights', (j) => expect(j.avgScore).toBeGreaterThan(0)],
        ['upgrades-all', (j) => expect(j.metrics).toBeDefined()],
        ['insights-national', (j) => expect(j.totalHomeowners).toBe(114)],
        ['advisor-sessions', (j) => expect(j.metrics).toBeDefined()],
        ['sentiment-all', (j) => expect(j.avgConfidence).toBe(84)],
        ['coach-all', (j) => expect(j.totalNudgesSent).toBe(540)],
        [
          'orchestrator-state',
          (j) => expect(j.cycles).toBeGreaterThanOrEqual(124),
        ],
      ];

    for (const [route, assertFn] of getRoutes) {
      const call = createMockReqRes({ method: 'GET', query: { route } });
      await suiteHandler(call.req, call.res);
      expect(call.getStatus()).toBe(200);
      assertFn(call.getJson());
    }

    const upgradesRefreshed = createMockReqRes({
      method: 'GET',
      query: { route: 'upgrades-all', refresh: '2' },
    });
    await suiteHandler(upgradesRefreshed.req, upgradesRefreshed.res);
    expect(upgradesRefreshed.getStatus()).toBe(200);
    expect(
      (upgradesRefreshed.getJson().metrics as { totalHomeowners: number })
        .totalHomeowners,
    ).toBe(115);

    const grantUpdate = createMockReqRes({
      method: 'POST',
      query: { route: 'grants-update' },
      body: { submission_id: 'sub_2026_09_101', status: 'approved' },
    });
    await suiteHandler(grantUpdate.req, grantUpdate.res);
    expect(grantUpdate.getStatus()).toBe(200);
    expect((grantUpdate.getJson().record as { status: string }).status).toBe(
      'approved',
    );

    const piUpdate = createMockReqRes({
      method: 'POST',
      query: { route: 'postinstall-update' },
      body: { postInstall_id: 'pi_2026_09_201', event: 'seai_paid' },
    });
    await suiteHandler(piUpdate.req, piUpdate.res);
    expect(piUpdate.getStatus()).toBe(200);
    expect(
      (piUpdate.getJson().record as { seaiPayment: { status: string } })
        .seaiPayment.status,
    ).toBe('paid');

    const natGen = createMockReqRes({
      method: 'POST',
      query: { route: 'insights-national-generate' },
      body: { runCount: 2 },
    });
    await suiteHandler(natGen.req, natGen.res);
    expect(natGen.getStatus()).toBe(200);
    expect(natGen.getJson().totalHomeowners).toBe(115);

    const orchRun = createMockReqRes({
      method: 'POST',
      query: { route: 'orchestrator-run' },
      body: {},
    });
    await suiteHandler(orchRun.req, orchRun.res);
    expect(orchRun.getStatus()).toBe(200);
    expect(orchRun.getJson().cycles).toBeGreaterThanOrEqual(125);

    const badMethod = createMockReqRes({
      method: 'POST',
      query: { route: 'upgrades-all' },
    });
    await suiteHandler(badMethod.req, badMethod.res);
    expect(badMethod.getStatus()).toBe(405);

    const unknownRoute = createMockReqRes({
      method: 'GET',
      query: { route: 'non-existent' },
    });
    await suiteHandler(unknownRoute.req, unknownRoute.res);
    expect(unknownRoute.getStatus()).toBe(404);
  });

  it('GET & POST /api/suite handles all Phase 1–14 Core Intelligence routes', async () => {
    const getRoutes: Array<[string, (json: Record<string, unknown>) => void]> =
      [
        ['core-status', (j) => expect(j.backlinkCount).toBe(15)],
        [
          'analytics-regional-heatmap',
          (j) => expect(Array.isArray(j.regions)).toBe(true),
        ],
        ['autonomy-history', (j) => expect(j.history).toBeDefined()],
        ['fusion-history', (j) => expect(j.history).toBeDefined()],
        ['growth-history', (j) => expect(j.history).toBeDefined()],
        ['strategy-history', (j) => expect(j.memory).toBeDefined()],
        ['simulation-latest', (j) => expect(j.simState).toBeDefined()],
      ];

    for (const [route, assertFn] of getRoutes) {
      const call = createMockReqRes({
        method: 'GET',
        query: { route, refresh: '2' },
      });
      await suiteHandler(call.req, call.res);
      expect(call.getStatus()).toBe(200);
      expect(call.getJson().ok).toBe(true);
      assertFn(call.getJson());
    }

    const backlinks = createMockReqRes({
      method: 'POST',
      query: { route: 'seo-backlink-discovery' },
      body: { targetUrl: 'https://ecosmarthomes.ie', refresh: 2 },
    });
    await suiteHandler(backlinks.req, backlinks.res);
    expect(backlinks.getStatus()).toBe(200);
    expect((backlinks.getJson().backlinks as unknown[]).length).toBe(4);

    const compDiff = createMockReqRes({
      method: 'POST',
      query: { route: 'seo-competitor-diff' },
      body: {
        competitors: ['retrofitireland.ie', 'greenhomehub.ie'],
        refresh: 2,
      },
    });
    await suiteHandler(compDiff.req, compDiff.res);
    expect(compDiff.getStatus()).toBe(200);
    expect((compDiff.getJson().competitors as unknown[]).length).toBe(2);

    const marlRollback = createMockReqRes({
      method: 'POST',
      query: { route: 'marl-rollback-decision' },
      body: { lastAction: 'content-publish', runCount: 2 },
    });
    await suiteHandler(marlRollback.req, marlRollback.res);
    expect(marlRollback.getStatus()).toBe(200);
    expect(marlRollback.getJson().marl).toBeDefined();

    const marlVote = createMockReqRes({
      method: 'POST',
      query: { route: 'marl-consensus-vote' },
      body: { job: { type: 'editorial' }, runCount: 2 },
    });
    await suiteHandler(marlVote.req, marlVote.res);
    expect(marlVote.getStatus()).toBe(200);
    expect(
      (marlVote.getJson().consensus as { approved: boolean }).approved,
    ).toBe(true);
  });

  it('GET & POST /api/suite handles all Phase 15–28 Strategy & Retrofit routes', async () => {
    const getRoutes: Array<[string, (json: Record<string, unknown>) => void]> =
      [
        [
          'negotiation-latest',
          (j) => expect(Array.isArray(j.votes)).toBe(true),
        ],
        [
          'budget-latest',
          (j) => expect(typeof j.recommendedShift).toBe('number'),
        ],
        ['watchdog-latest', (j) => expect(Array.isArray(j.alerts)).toBe(true)],
        [
          'landing-latest',
          (j) => expect(Array.isArray(j.suggestions)).toBe(true),
        ],
        [
          'ecosystem-latest',
          (j) =>
            expect(
              typeof (j.strategy as Record<string, unknown>)
                .increaseRetrofitLeads,
            ).toBe('number'),
        ],
        [
          'evolution-latest',
          (j) =>
            expect((j.strategy as { mutations: number }).mutations).toBe(5),
        ],
        [
          'content-latest',
          (j) => expect(String(j.contentDraft)).toContain('Pass #2'),
        ],
        [
          'conflict-latest',
          (j) =>
            expect((j.conflict as { approvals: number }).approvals).toBe(2),
        ],
        [
          'grants-funnel-insights',
          (j) =>
            expect(
              (j.funnel as { totalSubmissions: number }).totalSubmissions,
            ).toBe(145),
        ],
        ['grants-history', (j) => expect(Array.isArray(j.history)).toBe(true)],
        [
          'advisor-bookings',
          (j) => expect(Array.isArray(j.bookings)).toBe(true),
        ],
        ['advisor-calendar', (j) => expect(Array.isArray(j.slots)).toBe(true)],
        [
          'homeowners-insights',
          (j) =>
            expect(
              (j.metrics as { totalRegisteredHomeowners: number })
                .totalRegisteredHomeowners,
            ).toBe(126),
        ],
        [
          'retrofit-insights',
          (j) =>
            expect(
              (j.metrics as { totalPlansGenerated: number })
                .totalPlansGenerated,
            ).toBe(88),
        ],
        [
          'contractors-pool',
          (j) => expect(Array.isArray(j.contractors)).toBe(true),
        ],
        ['jobs-list', (j) => expect(Array.isArray(j.jobs)).toBe(true)],
      ];

    for (const [route, assertFn] of getRoutes) {
      const call = createMockReqRes({
        method: 'GET',
        query: { route, refresh: '2' },
      });
      await suiteHandler(call.req, call.res);
      expect(call.getStatus()).toBe(200);
      expect(call.getJson().ok).toBe(true);
      assertFn(call.getJson());
    }

    const confirmBooking = createMockReqRes({
      method: 'POST',
      query: { route: 'advisor-confirm' },
      body: { booking_id: 'bkg_2026_09_301' },
    });
    await suiteHandler(confirmBooking.req, confirmBooking.res);
    expect(confirmBooking.getStatus()).toBe(200);
    expect(confirmBooking.getJson().status).toBe('confirmed');

    const updateJob = createMockReqRes({
      method: 'POST',
      query: { route: 'jobs-update' },
      body: { job_id: 'job_2026_09_501', status: 'in_progress' },
    });
    await suiteHandler(updateJob.req, updateJob.res);
    expect(updateJob.getStatus()).toBe(200);
    expect(updateJob.getJson().status).toBe('in_progress');
  });

  it('GET & POST /api/suite covers all core SEO tabs, overview widgets, portal, and MARL/RL routes', async () => {
    const postRoutes: Array<
      [string, Record<string, unknown>, (json: Record<string, unknown>) => void]
    > = [
      [
        'seo-sitemap-scan',
        { url: 'ecosmarthomes.ie' },
        (j) => expect(j.healthy).toBe(true),
      ],
      [
        'seo-discover-content-ideas',
        { site: 'ecosmarthomes.ie', guidance: 'heat pumps' },
        (j) => expect(Array.isArray(j.ideas)).toBe(true),
      ],
      [
        'seo-pillar-ideas',
        { pillarTopic: 'Solar PV Ireland' },
        (j) => expect(Array.isArray(j.pillars)).toBe(true),
      ],
      [
        'seo-link-opportunities',
        { url: 'ecosmarthomes.ie' },
        (j) => expect(Array.isArray(j.opportunities)).toBe(true),
      ],
      [
        'seo-generate-link-bait',
        { baitType: 'Calculator' },
        (j) => expect(Array.isArray(j.assets)).toBe(true),
      ],
      [
        'seo-regional-batch-generate',
        {},
        (j) => expect(j.countiesGenerated).toBe(26),
      ],
      [
        'cms-publish',
        { title: 'SEAI Grants 2026', domain: 'ecosmarthomes.ie' },
        (j) => expect(j.mode).toBe('local'),
      ],
      [
        'qa',
        { question: 'What is the heat pump grant?' },
        (j) => expect(String(j.answer)).toContain('12,500'),
      ],
      [
        'drift-auto-repair',
        {},
        (j) =>
          expect(
            (j.result as { repairsSuccessful: number }).repairsSuccessful,
          ).toBe(1),
      ],
      [
        'grants-eligibility',
        { eircode: 'V94 X2C9', goals: ['Heat Pump'] },
        (j) =>
          expect(
            (j.plan as { totalGrantAmount: number }).totalGrantAmount,
          ).toBe(18100),
      ],
      [
        'advisor-book',
        { name: 'Orla Byrne', date: '2026-12-18', time: '11:00' },
        (j) => expect((j.booking as { status: string }).status).toBe('pending'),
      ],
      [
        'rl-evaluate-reward',
        { agentId: 'heat-pumps' },
        (j) => expect((j.record as { reward: number }).reward).toBe(0.91),
      ],
    ];

    for (const [route, body, assertFn] of postRoutes) {
      const call = createMockReqRes({
        method: 'POST',
        query: { route },
        body,
      });
      await suiteHandler(call.req, call.res);
      expect(call.getStatus()).toBe(200);
      expect(call.getJson().ok).toBe(true);
      assertFn(call.getJson());
    }

    const getRoutes: Array<[string, (json: Record<string, unknown>) => void]> =
      [
        ['keywords-stability-map', (j) => expect(j.stabilityMap).toBeDefined()],
        ['predictive-dashboard', (j) => expect(j.summary).toBeDefined()],
        ['unified-analytics', (j) => expect(j.harbor).toBeDefined()],
        [
          'analytics-ai-referrals',
          (j) => expect(Array.isArray(j.sources)).toBe(true),
        ],
        [
          'automation-logs-panel',
          (j) => expect(Array.isArray(j.logs)).toBe(true),
        ],
        ['drift-report-panel', (j) => expect(j.report).toBeDefined()],
        ['user-me', (j) => expect(j.eircode).toBe('V94 X2C9')],
        ['marl-coordinator-state', (j) => expect(j.coordinator).toBeDefined()],
        ['marl-genomes', (j) => expect(j.genomes).toBeDefined()],
      ];

    for (const [route, assertFn] of getRoutes) {
      const call = createMockReqRes({
        method: 'GET',
        query: { route, refresh: '2' },
      });
      await suiteHandler(call.req, call.res);
      expect(call.getStatus()).toBe(200);
      expect(call.getJson().ok).toBe(true);
      assertFn(call.getJson());
    }
  });
});
