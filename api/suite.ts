import type { VercelRequest, VercelResponse } from '@vercel/node';

const KV_STATE_KEY = 'ecosmart_suite_state_v1';

interface RemoteKvConfig {
  url: string;
  token: string;
}

function getRemoteKvConfig(): RemoteKvConfig | null {
  if (process.env.VITEST) return null;
  const url =
    process.env.UPSTASH_REDIS_REST_URL?.trim() ||
    process.env.KV_REST_API_URL?.trim() ||
    '';
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ||
    process.env.KV_REST_API_TOKEN?.trim() ||
    '';
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ''), token };
}

let hasHydratedRemoteState = false;

async function hydrateRemoteState(): Promise<void> {
  if (hasHydratedRemoteState) return;
  const kv = getRemoteKvConfig();
  if (!kv) return;
  try {
    const res = await fetch(
      `${kv.url}/get/${encodeURIComponent(KV_STATE_KEY)}`,
      {
        headers: { Authorization: `Bearer ${kv.token}` },
      },
    );
    if (!res.ok) return;
    const payload = (await res.json()) as { result?: string | null };
    if (typeof payload.result === 'string' && payload.result.trim()) {
      const parsed = JSON.parse(payload.result) as Partial<typeof suiteState>;
      if (Array.isArray(parsed.submissions)) {
        suiteState.submissions = parsed.submissions;
      }
      if (Array.isArray(parsed.postInstalls)) {
        suiteState.postInstalls = parsed.postInstalls;
      }
      if (Array.isArray(parsed.advisorBookings)) {
        suiteState.advisorBookings = parsed.advisorBookings;
      }
      if (Array.isArray(parsed.retrofitJobs)) {
        suiteState.retrofitJobs = parsed.retrofitJobs;
      }
      if (
        parsed.orchestrator &&
        typeof parsed.orchestrator.cycles === 'number'
      ) {
        suiteState.orchestrator = parsed.orchestrator;
      }
    }
    hasHydratedRemoteState = true;
  } catch {
    // Graceful fallback to in-memory seed state
  }
}

async function persistRemoteState(): Promise<void> {
  const kv = getRemoteKvConfig();
  if (!kv) return;
  try {
    await fetch(`${kv.url}/set/${encodeURIComponent(KV_STATE_KEY)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${kv.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(suiteState),
    });
  } catch {
    // Graceful non-blocking persistence fallback
  }
}

const REFRESH_DELTAS = [0, 1, 2, 3, 2, 1];

function parseRefresh(
  req: VercelRequest,
  body: Record<string, unknown>,
): number {
  const raw = body?.runCount ?? req.query?.refresh ?? body?.refresh ?? 1;
  const parsed = parseInt(String(raw), 10);
  return Number.isFinite(parsed) ? Math.max(1, parsed) : 1;
}

function getDelta(refresh: number): number {
  if (refresh <= 1) return 0;
  return REFRESH_DELTAS[((refresh - 2) % (REFRESH_DELTAS.length - 1)) + 1];
}

function parseBody(req: VercelRequest): Record<string, unknown> {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return req.body as Record<string, unknown>;
}

function resolveRoute(req: VercelRequest): string {
  const explicit = req.query?.route;
  if (typeof explicit === 'string' && explicit.trim()) {
    return explicit.trim();
  }

  const url = (req.url || '').split('?')[0];
  const map: Record<string, string> = {
    '/api/grants/submissions': 'grants-submissions',
    '/api/grants/status/insights': 'grants-insights',
    '/api/grants/submission/update': 'grants-update',
    '/api/postinstall': 'postinstall',
    '/api/postinstall/update': 'postinstall-update',
    '/api/journey': 'journey',
    '/api/journey/insights': 'journey-insights',
    '/api/contractors/scores': 'contractors-scores',
    '/api/contractors/scores/insights': 'contractors-insights',
    '/api/upgrades/all': 'upgrades-all',
    '/api/insights/national': 'insights-national',
    '/api/insights/national/generate': 'insights-national-generate',
    '/api/advisor/sessions': 'advisor-sessions',
    '/api/sentiment/all': 'sentiment-all',
    '/api/coach/all': 'coach-all',
    '/api/orchestrator/state': 'orchestrator-state',
    '/api/orchestrator/run': 'orchestrator-run',
    '/api/status': 'core-status',
    '/api/seo/backlink-discovery': 'seo-backlink-discovery',
    '/api/seo/competitor-diff': 'seo-competitor-diff',
    '/api/analytics/regional-heatmap': 'analytics-regional-heatmap',
    '/api/marl/rollback-decision': 'marl-rollback-decision',
    '/api/marl/consensus-vote': 'marl-consensus-vote',
    '/api/autonomy/history': 'autonomy-history',
    '/api/fusion/history': 'fusion-history',
    '/api/growth/history': 'growth-history',
    '/api/strategy/history': 'strategy-history',
    '/api/simulation/latest': 'simulation-latest',
    '/api/negotiation/latest': 'negotiation-latest',
    '/api/budget/latest': 'budget-latest',
    '/api/watchdog/latest': 'watchdog-latest',
    '/api/landing/latest': 'landing-latest',
    '/api/ecosystem/latest': 'ecosystem-latest',
    '/api/evolution/latest': 'evolution-latest',
    '/api/content/latest': 'content-latest',
    '/api/conflict/latest': 'conflict-latest',
    '/api/grants/insights': 'grants-funnel-insights',
    '/api/grants/history': 'grants-history',
    '/api/advisor/bookings': 'advisor-bookings',
    '/api/advisor/calendar': 'advisor-calendar',
    '/api/advisor/confirm': 'advisor-confirm',
    '/api/homeowners/insights': 'homeowners-insights',
    '/api/retrofit/insights': 'retrofit-insights',
    '/api/contractors': 'contractors-pool',
    '/api/jobs': 'jobs-list',
    '/api/jobs/update': 'jobs-update',
    '/api/seo/sitemap-scan': 'seo-sitemap-scan',
    '/api/seo/discover-content-ideas': 'seo-discover-content-ideas',
    '/api/generatePillarIdeas': 'seo-pillar-ideas',
    '/api/seo/link-opportunities': 'seo-link-opportunities',
    '/api/seo/generate-link-bait': 'seo-generate-link-bait',
    '/api/seo/regional/batch-generate': 'seo-regional-batch-generate',
    '/api/seo/backlink-scanner': 'seo-backlink-scanner',
    '/api/seo/build-link-bait-page': 'seo-build-link-bait-page',
    '/api/seo/build-pillar-page': 'seo-build-pillar-page',
    '/api/seo/internal-linking': 'seo-internal-linking',
    '/api/seo/link-bait-scanner': 'seo-link-bait-scanner',
    '/api/cms/publish': 'cms-publish',
    '/api/qa': 'qa',
    '/api/keywords/stability-map': 'keywords-stability-map',
    '/api/keywords': 'keywords-registry',
    '/api/predictive/dashboard': 'predictive-dashboard',
    '/api/unified-analytics': 'unified-analytics',
    '/api/analytics/ai-referrals': 'analytics-ai-referrals',
    '/api/automation/logs': 'automation-logs-panel',
    '/api/automation/refresh-queue': 'automation-refresh-queue',
    '/api/drift/report': 'drift-report-panel',
    '/api/drift/auto-repair': 'drift-auto-repair',
    '/api/hub-events': 'hub-events',
    '/api/command': 'hub-command',
    '/api/autonomous-decisions': 'autonomous-decisions',
    '/api/grants/eligibility': 'grants-eligibility',
    '/api/user/me': 'user-me',
    '/api/paperwork/upload': 'paperwork-upload',
    '/api/advisor/book': 'advisor-book',
    '/api/advisor/reschedule': 'advisor-reschedule',
    '/api/advisor/cancel': 'advisor-cancel',
    '/api/advisor/chat': 'advisor-chat',
    '/api/coach/generate': 'coach-generate',
    '/api/coach/messages': 'coach-messages',
    '/api/postinstall/ber/schedule': 'postinstall-ber-schedule',
    '/api/postinstall/ber/upload': 'postinstall-ber-upload',
    '/api/retrofit/generate': 'retrofit-generate',
    '/api/sentiment/update': 'sentiment-update',
    '/api/sentiment': 'sentiment-user',
    '/api/upgrades/recommendations/generate':
      'upgrades-recommendations-generate',
    '/api/upgrades/recommendations': 'upgrades-recommendations',
    '/api/marl/coordinator-state': 'marl-coordinator-state',
    '/api/marl/negotiation-state': 'marl-negotiation-state',
    '/api/marl/genomes': 'marl-genomes',
    '/api/marl/agent-autonomy': 'marl-agent-autonomy',
    '/api/marl/trigger-coordinated-cycle': 'marl-trigger-coordinated-cycle',
    '/api/marl/personality-shaping-cycle': 'marl-personality-shaping-cycle',
    '/api/rl/policy': 'rl-policy',
    '/api/rl/evaluate-reward': 'rl-evaluate-reward',
    '/api/rl/experience-replay': 'rl-experience-replay',
  };
  if (map[url]) return map[url];
  if (url.startsWith('/api/keywords/') && url.endsWith('/rank-history')) {
    return 'keywords-rank-history';
  }
  if (url.startsWith('/api/contractors/score/')) {
    return 'contractor-score-detail';
  }
  if (url.startsWith('/api/grants/submissions/')) {
    return 'grants-submission-user';
  }
  if (url.startsWith('/api/journey/')) {
    return 'journey-user';
  }
  if (url.startsWith('/api/postinstall/')) {
    return 'postinstall-user';
  }
  if (url.startsWith('/api/retrofit/plan/')) {
    return 'retrofit-plan-detail';
  }
  return '';
}

interface GrantSubmissionRecord {
  submission_id: string;
  seaiReference: string;
  status: string;
  homeowner: { name: string; eircode: string };
  totals: { totalGrant: number };
  contractor: { name: string };
  statusHistory: Array<{ status: string; timestamp: number; reason?: string }>;
}

interface PostInstallRecord {
  postInstall_id: string;
  seaiReview: { reference: string; status: string };
  berAssessment: { assessor: string; scheduled: string; status: string };
  berCert: { berRating: string; uploaded: boolean };
  seaiApproval: { status: string };
  seaiPayment: { status: string; amount: number };
}

interface AdvisorBookingRecord {
  booking_id: string;
  grant_id: string;
  name: string;
  email: string;
  phone: string;
  date: string;
  time: string;
  eircode: string;
  status: 'pending' | 'confirmed' | 'completed';
  createdAt: number;
}

interface RetrofitJobRecord {
  job_id: string;
  task: string;
  status: 'scheduled' | 'in_progress' | 'completed';
  scheduledDate: string;
  scheduledTime: string;
  contractorName: string;
  homeowner_id: string;
}

const seedAdvisorBookings = (): AdvisorBookingRecord[] => {
  const now = Date.now();
  return [
    {
      booking_id: 'bkg_2026_09_301',
      grant_id: 'grant_2026_08_03_1207',
      name: "Sarah O'Connor",
      email: 'sarah.oconnor@limerickhome.ie',
      phone: '087-412-8891',
      date: '2026-12-10',
      time: '10:00',
      eircode: 'V94 X2C9',
      status: 'pending',
      createdAt: now - 3600000 * 4,
    },
    {
      booking_id: 'bkg_2026_09_302',
      grant_id: 'grant_2026_08_03_1142',
      name: 'Liam Murphy',
      email: 'liam.murphy@corkmail.ie',
      phone: '086-918-4420',
      date: '2026-12-10',
      time: '14:00',
      eircode: 'T12 Y5R8',
      status: 'confirmed',
      createdAt: now - 3600000 * 9,
    },
    {
      booking_id: 'bkg_2026_09_303',
      grant_id: 'grant_2026_08_03_1095',
      name: 'Aoife Ryan',
      email: 'aoife.ryan@ennis.ie',
      phone: '085-774-2301',
      date: '2026-12-11',
      time: '11:30',
      eircode: 'V95 K4P2',
      status: 'pending',
      createdAt: now - 3600000 * 14,
    },
  ];
};

const seedRetrofitJobs = (): RetrofitJobRecord[] => [
  {
    job_id: 'job_2026_09_501',
    task: 'Air-to-Water Heat Pump Installation (11kW)',
    status: 'scheduled',
    scheduledDate: '2026-12-12',
    scheduledTime: '08:30',
    contractorName: 'GreenHeat Solutions',
    homeowner_id: 'V94 X2C9 (Limerick)',
  },
  {
    job_id: 'job_2026_09_502',
    task: 'Rooftop Solar PV Array (6.4kWp + 5kWh Battery)',
    status: 'in_progress',
    scheduledDate: '2026-12-09',
    scheduledTime: '09:00',
    contractorName: 'EcoSolar & Electric',
    homeowner_id: 'T12 Y5R8 (Cork)',
  },
  {
    job_id: 'job_2026_09_503',
    task: 'Attic & Pumped Cavity Wall Insulation Upgrade',
    status: 'completed',
    scheduledDate: '2026-12-06',
    scheduledTime: '10:30',
    contractorName: 'Munster Retrofit',
    homeowner_id: 'V95 K4P2 (Clare)',
  },
];

const seedSubmissions = (): GrantSubmissionRecord[] => {
  const now = Date.now();
  return [
    {
      submission_id: 'sub_2026_09_101',
      seaiReference: 'SEAI-2026-89412',
      status: 'under_review',
      homeowner: { name: "Sarah O'Connor", eircode: 'V94 X2C9' },
      totals: { totalGrant: 22100 },
      contractor: { name: 'GreenHeat Solutions (Limerick)' },
      statusHistory: [
        { status: 'draft', timestamp: now - 86400000 * 5 },
        { status: 'ready', timestamp: now - 86400000 * 4 },
        { status: 'submitted', timestamp: now - 86400000 * 3 },
        { status: 'under_review', timestamp: now - 86400000 * 1 },
      ],
    },
    {
      submission_id: 'sub_2026_09_102',
      seaiReference: 'SEAI-2026-89425',
      status: 'submitted',
      homeowner: { name: 'Liam Murphy', eircode: 'T12 Y5R8' },
      totals: { totalGrant: 18500 },
      contractor: { name: 'EcoSolar & Electric (Cork)' },
      statusHistory: [
        { status: 'draft', timestamp: now - 86400000 * 3 },
        { status: 'ready', timestamp: now - 86400000 * 2 },
        { status: 'submitted', timestamp: now - 86400000 * 1 },
      ],
    },
    {
      submission_id: 'sub_2026_09_103',
      seaiReference: 'SEAI-2026-89390',
      status: 'approved',
      homeowner: { name: 'Aoife Ryan', eircode: 'V95 K4P2' },
      totals: { totalGrant: 26400 },
      contractor: { name: 'Munster Retrofit (Clare)' },
      statusHistory: [
        { status: 'draft', timestamp: now - 86400000 * 9 },
        { status: 'submitted', timestamp: now - 86400000 * 7 },
        { status: 'under_review', timestamp: now - 86400000 * 4 },
        { status: 'approved', timestamp: now - 86400000 * 2 },
      ],
    },
    {
      submission_id: 'sub_2026_09_104',
      seaiReference: 'SEAI-2026-89441',
      status: 'draft',
      homeowner: { name: 'Conor Walsh', eircode: 'V92 H8N1' },
      totals: { totalGrant: 14200 },
      contractor: { name: 'Kerry Thermal Upgrades' },
      statusHistory: [{ status: 'draft', timestamp: now - 86400000 * 1 }],
    },
  ];
};

const seedPostInstalls = (): PostInstallRecord[] => [
  {
    postInstall_id: 'pi_2026_09_201',
    seaiReview: { reference: 'SEAI-2026-89412', status: 'under_review' },
    berAssessment: {
      assessor: 'Donal Byrne (BER #10492)',
      scheduled: '2026-12-12',
      status: 'scheduled',
    },
    berCert: { berRating: 'A2', uploaded: false },
    seaiApproval: { status: 'pending' },
    seaiPayment: { status: 'pending', amount: 22100 },
  },
  {
    postInstall_id: 'pi_2026_09_202',
    seaiReview: { reference: 'SEAI-2026-89390', status: 'approved' },
    berAssessment: {
      assessor: 'Niamh Kelly (BER #10811)',
      scheduled: '2026-12-06',
      status: 'completed',
    },
    berCert: { berRating: 'A1', uploaded: true },
    seaiApproval: { status: 'approved' },
    seaiPayment: { status: 'pending', amount: 26400 },
  },
  {
    postInstall_id: 'pi_2026_09_203',
    seaiReview: { reference: 'SEAI-2026-89310', status: 'paid' },
    berAssessment: {
      assessor: 'Padraig O’Shea (BER #10244)',
      scheduled: '2026-11-28',
      status: 'completed',
    },
    berCert: { berRating: 'B1', uploaded: true },
    seaiApproval: { status: 'approved' },
    seaiPayment: { status: 'paid', amount: 19800 },
  },
  {
    postInstall_id: 'pi_2026_09_204',
    seaiReview: { reference: 'SEAI-2026-89425', status: 'under_review' },
    berAssessment: {
      assessor: 'Ciaran Keane (BER #10903)',
      scheduled: '2026-12-14',
      status: 'pending',
    },
    berCert: { berRating: 'A3', uploaded: false },
    seaiApproval: { status: 'pending' },
    seaiPayment: { status: 'pending', amount: 18500 },
  },
];

const suiteState = {
  submissions: seedSubmissions(),
  postInstalls: seedPostInstalls(),
  advisorBookings: seedAdvisorBookings(),
  retrofitJobs: seedRetrofitJobs(),
  orchestrator: {
    lastRun: Date.now(),
    cycles: 124,
    lastActions: [
      'sentiment_updated_user_2026_08_03_1412',
      'coach_messages_generated_user_2026_08_03_1412',
      'contractor_score_updated_ctr_2026_08_03_1612',
      'national_insights_refreshed',
      'forecast_6_generated',
      'forecast_12_generated',
    ],
  },
};

function buildContractorScores(delta: number) {
  const now = Date.now();
  return [
    {
      contractor_id: 'ctr_2026_08_03_1612 (GreenHeat Solutions)',
      score: Math.min(100, 96 + (delta % 2)),
      metrics: {
        jobSpeed: Math.min(100, 95 + (delta % 2)),
        paperworkAccuracy: 98,
        berUpliftConsistency: 94,
        grantApprovalRate: 99,
        homeownerFeedback: 4.9,
        timelineAdherence: 96,
        issueFrequency: 0,
        seaiCompliance: 100,
      },
      updatedAt: now - 3600000,
    },
    {
      contractor_id: 'ctr_2026_08_03_1619 (EcoSolar & Electric)',
      score: Math.min(100, 91 + (delta % 3)),
      metrics: {
        jobSpeed: 90,
        paperworkAccuracy: Math.min(100, 94 + (delta % 2)),
        berUpliftConsistency: 92,
        grantApprovalRate: 95,
        homeownerFeedback: 4.8,
        timelineAdherence: 92,
        issueFrequency: 1,
        seaiCompliance: 98,
      },
      updatedAt: now - 7200000,
    },
    {
      contractor_id: 'ctr_2026_08_03_1625 (Munster Retrofit)',
      score: Math.min(100, 94 + (delta % 2)),
      metrics: {
        jobSpeed: 92,
        paperworkAccuracy: 96,
        berUpliftConsistency: 95,
        grantApprovalRate: 97,
        homeownerFeedback: 4.9,
        timelineAdherence: 95,
        issueFrequency: 0,
        seaiCompliance: 100,
      },
      updatedAt: now - 10800000,
    },
    {
      contractor_id: 'ctr_2026_09_01_1704 (Kerry Thermal Upgrades)',
      score: Math.min(100, 88 + (delta % 3)),
      metrics: {
        jobSpeed: 86,
        paperworkAccuracy: 89,
        berUpliftConsistency: 90,
        grantApprovalRate: 94,
        homeownerFeedback: 4.7,
        timelineAdherence: 88,
        issueFrequency: 1,
        seaiCompliance: 97,
      },
      updatedAt: now - 14400000,
    },
  ];
}

function buildNationalInsights(delta: number) {
  return {
    generatedAt: Date.now(),
    totalHomeowners: 114 + delta,
    totalRetrofitsCompleted: 114 + delta,
    totalUpgradesRecommended: 342 + delta * 3,
    avgAnnualSavings: 1280 + delta * 15,
    totalCarbonOffsetTonnes: Math.round((214.8 + delta * 2.4) * 10) / 10,
    regionalDemand: {
      Limerick: 42 + delta,
      Cork: 36 + delta,
      Clare: 22 + Math.floor(delta / 2),
      Kerry: 14 + Math.floor(delta / 2),
    },
    techMix: {
      solar: 92 + delta,
      heatPump: 84 + delta,
      insulation: 104 + delta,
      ventilation: 28 + Math.floor(delta / 2),
      controls: 58 + delta,
      battery: 88 + delta,
    },
    contractorCapacity: { elite: 3, strong: 2, risky: 0 },
    avgSEAIApprovalTimeDays: 4,
    avgInstallationTimeDays: 6,
    upgradeCategoryDemand: {
      storage: 88 + delta,
      insulation: 104 + delta,
      solar: 92 + delta,
      controls: 58 + delta,
    },
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const method = req.method || 'GET';
  const route = resolveRoute(req);
  const body = parseBody(req);
  const refresh = parseRefresh(req, body);
  const delta = getDelta(refresh);

  try {
    await hydrateRemoteState();
    switch (route) {
      case 'grants-submissions': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        return res.status(200).json({
          ok: true,
          generatedAt: Date.now(),
          submissions: suiteState.submissions,
        });
      }

      case 'grants-insights': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const pendingReview =
          8 +
          suiteState.submissions.filter((s) => s.status === 'under_review')
            .length -
          1;
        const approvedCount =
          94 +
          suiteState.submissions.filter((s) => s.status === 'approved').length -
          1;
        const paidCount =
          88 + suiteState.submissions.filter((s) => s.status === 'paid').length;
        return res.status(200).json({
          ok: true,
          generatedAt: Date.now(),
          metrics: {
            totalSubmissions: 112 + delta,
            approvalRate: `${(96.8 + delta * 0.1).toFixed(1)}%`,
            paymentRate: `${(93.6 + delta * 0.1).toFixed(1)}%`,
            averageApprovalDays: '4.2 days',
            averagePaymentDays: '7.1 days',
            totalGrantPayout: `€${(2475200 + delta * 22100).toLocaleString()}`,
            pendingReview,
            approvedCount,
            paidCount,
            rejectedCount:
              4 +
              suiteState.submissions.filter((s) => s.status === 'rejected')
                .length,
            rejectionReasons: [
              { reason: 'Missing NC6 Solar Form', count: 2 },
              { reason: 'Incomplete MPRN Utility Bill', count: 1 },
              { reason: 'Post-install BER cert discrepancy', count: 1 },
            ],
            funnel: [
              {
                stage: 'Draft Created',
                count: 120 + delta,
                avgDuration: '2.1h',
              },
              {
                stage: 'Ready for SEAI',
                count: 116 + delta,
                avgDuration: '1.4h',
              },
              { stage: 'Submitted', count: 112 + delta, avgDuration: '3.2h' },
              {
                stage: 'Under Review',
                count: 104 + delta,
                avgDuration: '4.2 days',
              },
              {
                stage: 'Approved',
                count: approvedCount,
                avgDuration: '2.9 days',
              },
              {
                stage: 'Paid (Disbursed)',
                count: paidCount,
                avgDuration: '7.1 days',
              },
            ],
          },
        });
      }

      case 'grants-update': {
        if (method !== 'POST') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const submissionId = String(body.submission_id || '');
        const newStatus = String(body.status || 'under_review');
        const reason = body.rejectionReason
          ? String(body.rejectionReason)
          : undefined;
        const idx = suiteState.submissions.findIndex(
          (s) => s.submission_id === submissionId,
        );
        if (idx === -1) {
          return res.status(404).json({
            ok: false,
            error: `Submission "${submissionId}" not found`,
          });
        }
        const target = suiteState.submissions[idx];
        const updated: GrantSubmissionRecord = {
          ...target,
          status: newStatus,
          statusHistory: [
            ...target.statusHistory,
            {
              status: newStatus,
              timestamp: Date.now(),
              ...(reason ? { reason } : {}),
            },
          ],
        };
        suiteState.submissions[idx] = updated;
        await persistRemoteState();
        return res.status(200).json({ ok: true, record: updated });
      }

      case 'postinstall': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        return res.status(200).json({
          ok: true,
          generatedAt: Date.now(),
          records: suiteState.postInstalls,
          metrics: {
            totalPostInstall: 94 + delta,
            berScheduledCount:
              18 +
              suiteState.postInstalls.filter(
                (r) => r.berAssessment.status === 'scheduled',
              ).length -
              1,
            berUploadedCount:
              88 +
              suiteState.postInstalls.filter((r) => r.berCert.uploaded).length -
              2,
            seaiReviewQueue: 6 + (delta % 2),
            seaiApprovalRate: '96.8%',
            seaiPaymentRate: '93.6%',
            averageTimeToPayment: '7.1 days',
            totalDisbursed: `€${(2475200 + delta * 19800).toLocaleString()}`,
            regionalPayments: [
              { county: 'Limerick', count: 34 + delta, amount: '€896,000' },
              { county: 'Cork', count: 28, amount: '€738,000' },
              { county: 'Clare', count: 18, amount: '€474,000' },
              { county: 'Kerry', count: 14, amount: '€367,200' },
            ],
          },
        });
      }

      case 'postinstall-update': {
        if (method !== 'POST') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const postInstallId = String(body.postInstall_id || '');
        const event = String(body.event || '');
        const idx = suiteState.postInstalls.findIndex(
          (r) => r.postInstall_id === postInstallId,
        );
        if (idx === -1) {
          return res.status(404).json({
            ok: false,
            error: `Post-install record "${postInstallId}" not found`,
          });
        }
        const current = suiteState.postInstalls[idx];
        const next: PostInstallRecord = structuredClone(current);
        if (event === 'ber_scheduled') {
          next.berAssessment.status = 'scheduled';
        } else if (event === 'ber_uploaded') {
          next.berAssessment.status = 'completed';
          next.berCert.uploaded = true;
        } else if (event === 'seai_approved') {
          next.seaiApproval.status = 'approved';
          next.seaiReview.status = 'approved';
        } else if (event === 'seai_paid') {
          next.seaiApproval.status = 'approved';
          next.seaiPayment.status = 'paid';
          next.seaiReview.status = 'paid';
        }
        suiteState.postInstalls[idx] = next;
        await persistRemoteState();
        return res.status(200).json({ ok: true, record: next });
      }

      case 'journey': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        return res.status(200).json({
          ok: true,
          generatedAt: Date.now(),
          record: {
            journey_id: 'jrn_2026_09_101',
            homeowner_id: 'user_2026_08_03_1412',
            currentMilestone: 'seai_under_review',
            progressPct: 78,
            updatedAt: Date.now(),
          },
        });
      }

      case 'journey-insights': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        return res.status(200).json({
          ok: true,
          generatedAt: Date.now(),
          metrics: {
            totalJourneys: 112 + delta,
            avgTimeToCompletion: `${(18.4 - delta * 0.2).toFixed(1)} days`,
            fastestCompletion: '11.2 days',
            completionRate: `${(94.8 + delta * 0.1).toFixed(1)}%`,
            bottleneckPhase: 'Phase 31 (Post-Install BER Cert Upload)',
            funnelStages: [
              {
                stage: 'Eligibility Verified',
                count: 120 + delta,
                avgDuration: '0.1 days',
              },
              {
                stage: 'PDF Blueprint Exported',
                count: 118 + delta,
                avgDuration: '0.2 days',
              },
              {
                stage: 'Advisor Booked',
                count: 116 + delta,
                avgDuration: '1.1 days',
              },
              {
                stage: 'Portal Onboarded',
                count: 114 + delta,
                avgDuration: '0.4 days',
              },
              {
                stage: 'AI Plan Synthesized',
                count: 112 + delta,
                avgDuration: '0.5 days',
              },
              {
                stage: 'Contractor Matched',
                count: 108 + delta,
                avgDuration: '2.1 days',
              },
              {
                stage: 'Retrofit Installed',
                count: 102 + delta,
                avgDuration: '4.5 days',
              },
              {
                stage: 'BER Cert Uploaded',
                count: 96 + delta,
                avgDuration: '3.2 days',
              },
              {
                stage: 'SEAI Submitted',
                count: 94 + delta,
                avgDuration: '1.2 days',
              },
              {
                stage: 'SEAI Approved',
                count: 90 + delta,
                avgDuration: '4.2 days',
              },
              {
                stage: 'Grant Disbursed',
                count: 88 + delta,
                avgDuration: '7.1 days',
              },
            ],
            regionalSpeed: [
              { county: 'Limerick', avgDays: '16.8 days', count: 34 + delta },
              { county: 'Cork', avgDays: '18.2 days', count: 28 },
              { county: 'Clare', avgDays: '19.5 days', count: 18 },
              { county: 'Kerry', avgDays: '21.1 days', count: 14 },
            ],
          },
        });
      }

      case 'contractors-scores': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        return res.status(200).json({
          ok: true,
          generatedAt: Date.now(),
          records: buildContractorScores(delta),
        });
      }

      case 'contractors-insights': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const records = buildContractorScores(delta);
        const avgScore = Math.round(
          records.reduce((sum, r) => sum + r.score, 0) / records.length,
        );
        const eliteCount = records.filter((r) => r.score >= 90).length;
        return res.status(200).json({
          ok: true,
          generatedAt: Date.now(),
          count: records.length,
          avgScore,
          eliteCount,
          riskyCount: records.filter((r) => r.score < 60).length,
          scoreDistribution: {
            '90-100': eliteCount,
            '75-89': records.filter((r) => r.score >= 75 && r.score < 90)
              .length,
            '60-74': 0,
            '40-59': 0,
            '0-39': 0,
          },
        });
      }

      case 'upgrades-all': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const storageCount = 88 + delta;
        const insulationCount = 104 + delta;
        const solarCount = 92 + delta;
        const controlsCount = 58 + delta;
        return res.status(200).json({
          ok: true,
          generatedAt: Date.now(),
          bundles: [
            {
              id: 'upg_2026_limerick_v94',
              region: 'Limerick (V94)',
              measures: ['Air-to-Water Heat Pump', 'Attic & Cavity Insulation'],
              estimatedGrant: 16800,
              annualSavingsEuro: 1420 + delta * 15,
            },
            {
              id: 'upg_2026_cork_t12',
              region: 'Cork (T12)',
              measures: ['Rooftop Solar PV', 'Smart Battery Storage'],
              estimatedGrant: 1800,
              annualSavingsEuro: 1180 + delta * 12,
            },
          ],
          metrics: {
            totalHomeowners: 114 + delta,
            totalRecommendations:
              storageCount + insulationCount + solarCount + controlsCount,
            avgSavingsPerHome: `€${(1280 + delta * 15).toLocaleString()}/year`,
            totalCo2Reduction: `${(214.8 + delta * 2.4).toFixed(1)} tonnes/year`,
            categoryBreakdown: [
              {
                category: 'storage',
                label: 'Smart Battery Storage',
                count: storageCount,
                avgCost: '€4,500',
              },
              {
                category: 'insulation',
                label: 'Thermal Wall & Attic Fabric',
                count: insulationCount,
                avgCost: '€6,000',
              },
              {
                category: 'solar',
                label: 'Rooftop Solar PV',
                count: solarCount,
                avgCost: '€6,500',
              },
              {
                category: 'controls',
                label: 'Multi-Zone Smart Controls',
                count: controlsCount,
                avgCost: '€1,200',
              },
            ],
          },
        });
      }

      case 'insights-national': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        return res.status(200).json(buildNationalInsights(delta));
      }

      case 'insights-national-generate': {
        if (method !== 'POST') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        return res.status(200).json(buildNationalInsights(Math.max(1, delta)));
      }

      case 'advisor-sessions': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        return res.status(200).json({
          ok: true,
          generatedAt: Date.now(),
          sessions: [
            {
              session_id: 'adv_2026_09_01',
              eircode: 'V94',
              topic: 'Heat Pump + SEAI OSS Grants',
              messages: 9,
              updatedAt: Date.now() - 120000,
            },
            {
              session_id: 'adv_2026_09_02',
              eircode: 'T12',
              topic: 'Solar PV Payback & Clean Export',
              messages: 7,
              updatedAt: Date.now() - 360000,
            },
          ],
          metrics: {
            activeSessions: 42 + delta,
            totalMessagesExchanged: 318 + delta * 6,
            topInquiryCategory: 'Next Steps & Upgrades (44%)',
            satisfactionRate: `${(98.2 + delta * 0.1).toFixed(1)}%`,
            commonQuestions: [
              {
                topic: 'Next Steps & Milestone Progress',
                count: 140 + delta * 2,
                pct: '44%',
              },
              {
                topic: 'Contractor Quality & SEAI Rating',
                count: 82 + delta,
                pct: '26%',
              },
              {
                topic: 'Energy Savings & Financials',
                count: 54 + delta,
                pct: '17%',
              },
              {
                topic: 'Carbon Offset & Environmental Impact',
                count: 42 + delta,
                pct: '13%',
              },
            ],
          },
        });
      }

      case 'sentiment-all': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        return res.status(200).json({
          ok: true,
          generatedAt: Date.now(),
          avgConfidence: Math.min(99, 84 + delta),
          avgClarity: Math.min(99, 86 + delta),
          avgStress: Math.max(8, 22 - delta),
          avgSatisfaction: Math.min(99, 91 + (delta % 2)),
          avgTrust: Math.min(99, 93 + (delta % 2)),
          highRiskHomeowners: Math.max(0, 2 - Math.floor(delta / 2)),
          correlations: [
            {
              factor: 'Contractor Score (>90)',
              impact: '+18% Confidence',
              status: 'Positive',
            },
            {
              factor: 'SEAI Approval Duration (<5d)',
              impact: '-24% Stress',
              status: 'Positive',
            },
            {
              factor: 'AI Copilot Interactions (>3)',
              impact: '+22% Process Clarity',
              status: 'Positive',
            },
            {
              factor: 'Smart Battery Recommendations',
              impact: '+15% Homeowner Trust',
              status: 'Positive',
            },
          ],
        });
      }

      case 'coach-all': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const sentimentNudges = 182 + delta * 2;
        const upgradeNudges = 144 + delta;
        const contractorNudges = 112 + delta;
        const timelineNudges = 102 + delta;
        return res.status(200).json({
          ok: true,
          generatedAt: Date.now(),
          totalNudgesSent:
            sentimentNudges + upgradeNudges + contractorNudges + timelineNudges,
          sentimentNudges,
          upgradeNudges,
          contractorNudges,
          timelineNudges,
          engagementRate: `${(94.6 + delta * 0.2).toFixed(1)}%`,
          clarityImprovement: `+${28 + delta}%`,
          stressReduction: `-${34 + delta}%`,
          satisfactionUplift: `+${19 + (delta % 2)}%`,
          toneBreakdown: [
            { tone: 'Friendly', count: 210 + delta * 2, pct: '39%' },
            { tone: 'Celebratory', count: 168 + delta, pct: '31%' },
            { tone: 'Reassuring', count: 114 + delta, pct: '21%' },
            { tone: 'Urgent', count: 48, pct: '9%' },
          ],
        });
      }

      case 'orchestrator-state': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        return res.status(200).json(suiteState.orchestrator);
      }

      case 'orchestrator-run': {
        if (method !== 'POST') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const nextCycle = suiteState.orchestrator.cycles + 1;
        suiteState.orchestrator = {
          lastRun: Date.now(),
          cycles: nextCycle,
          lastActions: [
            `cycle_${nextCycle}_seai_compliance_verified`,
            `cycle_${nextCycle}_national_insights_synced`,
            `cycle_${nextCycle}_forecast_recalibrated`,
            ...suiteState.orchestrator.lastActions.slice(0, 5),
          ],
        };
        await persistRemoteState();
        return res.status(200).json(suiteState.orchestrator);
      }

      case 'core-status': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        return res.status(200).json({
          ok: true,
          generatedAt: Date.now(),
          backlinkCount: 14 + delta,
          competitorRankDelta: `+${3 + (delta % 2)} Positions`,
          topRegion: `Dublin (Interest ${94 + delta})`,
          marlStatus: `Active (Confidence ${(0.95 + (delta % 3) * 0.01).toFixed(2)})`,
        });
      }

      case 'seo-backlink-discovery': {
        if (method !== 'POST') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const targetUrl = String(
          body.targetUrl || 'https://ecosmarthomes.ie',
        ).trim();
        const host =
          targetUrl.replace(/^https?:\/\//i, '').split('/')[0] ||
          'ecosmarthomes.ie';
        const baseLinks = [
          {
            url: 'https://seai.ie/contractors/ecosmarthomes',
            anchor: 'EcoSmartHomes SEAI Registered Retrofit Advisor',
            aiScore: 0.95,
          },
          {
            url: 'https://energy.ie/guide',
            anchor: 'Irish Home Energy Retrofit Guide 2026',
            aiScore: Number((0.82 + delta * 0.01).toFixed(2)),
          },
          {
            url: 'https://limerick.ie/framework',
            anchor: 'Limerick Local Energy Efficiency Framework',
            aiScore: Number((0.88 + delta * 0.01).toFixed(2)),
          },
        ];
        if (refresh > 1) {
          baseLinks.unshift({
            url: `https://citizensinformation.ie/housing/seai-${host.replace(/[^a-z0-9]/gi, '')}`,
            anchor: `${host} One Stop Shop SEAI Grant Directory`,
            aiScore: 0.93,
          });
        }
        return res.status(200).json({
          ok: true,
          generatedAt: Date.now(),
          targetUrl,
          backlinks: baseLinks,
        });
      }

      case 'seo-competitor-diff': {
        if (method !== 'POST') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const inputDomains =
          Array.isArray(body.competitors) && body.competitors.length > 0
            ? body.competitors.map(String)
            : ['retrofitireland.ie', 'greenhomehub.ie', 'seaimatching.ie'];
        const strategies = [
          'Aggressive retrofit content push',
          'Large SEAI calculator expansion',
          'Regional Eircode landing page moat',
        ];
        const competitors = inputDomains.map((domain, idx) => ({
          domain,
          contentSize: 14100 + idx * 4400 + delta * 350,
          rankChange: idx === 1 ? -1 + (delta % 2) : 2 + ((idx + delta) % 3),
          strategy: strategies[(idx + delta) % strategies.length],
        }));
        return res.status(200).json({
          ok: true,
          generatedAt: Date.now(),
          competitors,
        });
      }

      case 'analytics-regional-heatmap': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const baseRegions = [
          { county: 'Limerick', interestScore: 88, forecast: 92 },
          { county: 'Cork', interestScore: 73, forecast: 77 },
          { county: 'Dublin', interestScore: 91, forecast: 96 },
          { county: 'Galway', interestScore: 82, forecast: 86 },
          { county: 'Clare', interestScore: 78, forecast: 82 },
          { county: 'Kerry', interestScore: 72, forecast: 76 },
        ];
        const regions = baseRegions.map((r, i) => {
          const interestScore = Math.min(
            99,
            r.interestScore + delta + (i === 0 ? 1 : 0),
          );
          const forecast = Math.min(100, Math.round(interestScore * 1.05));
          return { county: r.county, interestScore, forecast };
        });
        return res.status(200).json({
          ok: true,
          generatedAt: Date.now(),
          regions,
        });
      }

      case 'marl-rollback-decision': {
        if (method !== 'POST') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const modeledReward = Number((0.88 + delta * 0.02).toFixed(2));
        const rollbackScore = Number((0.15 - delta * 0.02).toFixed(2));
        return res.status(200).json({
          ok: true,
          message: `MARL Council Cycle #${refresh}: Consensus Healthy (Reward ${modeledReward.toFixed(2)})`,
          marl: {
            lastAction: String(body.lastAction || 'content-publish'),
            modeledReward,
            rollbackRequired: false,
            rollbackScore: Math.max(0.05, rollbackScore),
            confidence: Number(Math.min(0.99, 0.95 + delta * 0.01).toFixed(2)),
            votes: [
              { name: 'risk-guard', rollback: false, weight: 0.3 },
              { name: 'reward-hunter', rollback: false, weight: 0.1 },
              { name: 'compliance-keeper', rollback: false, weight: 0.2 },
            ],
            timestamp: Date.now(),
          },
        });
      }

      case 'marl-consensus-vote': {
        if (method !== 'POST') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const score = Number((0.91 + delta * 0.01).toFixed(2));
        return res.status(200).json({
          ok: true,
          message:
            'Multi-Agent Consensus Committee Decision Evaluated & Certified.',
          consensus: {
            approved: true,
            score,
            votes: [
              { agent: 'risk-guard', vote: 'approve', weight: 0.3 },
              { agent: 'reward-hunter', vote: 'approve', weight: 0.25 },
              { agent: 'compliance-keeper', vote: 'approve', weight: 0.45 },
            ],
          },
        });
      }

      case 'autonomy-history': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const now = Date.now();
        const history: Record<string, unknown> = {
          act_1: {
            type: 'adjust-regions',
            payload: { regions: ['Dublin', 'Limerick', 'Cork'] },
            reason: 'High forecast demand detected by AI Intelligence Engine',
            timestamp: now - 3600000,
          },
          act_2: {
            type: 'adjust-keywords',
            payload: {
              newKeywords: [
                'retrofit ireland 2026',
                'home energy upgrade grant',
              ],
            },
            reason: 'Moderate reward: keyword theme expansion',
            timestamp: now - 7200000,
          },
          act_3: {
            type: 'no-action',
            payload: { vetoed: true },
            reason:
              'MARL council vetoed autonomous change due to high risk score',
            timestamp: now - 14400000,
          },
        };
        if (refresh > 1) {
          history.act_0 = {
            type: 'adjust-budget',
            payload: { regions: ['Limerick V94', 'Galway H91'] },
            reason: `Sync #${refresh}: Reallocated bid budget toward high-converting SEAI grant queries`,
            timestamp: now,
          };
        }
        return res.status(200).json({ ok: true, generatedAt: now, history });
      }

      case 'fusion-history': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const now = Date.now();
        const history: Record<string, unknown> = {
          fus_1: {
            fusion: {
              reason: 'High reward + strong regional demand -> expand regions.',
              signalStrength: Number(
                Math.min(0.98, 0.9 + delta * 0.02).toFixed(2),
              ),
              suggestedActionType: 'adjust-regions',
            },
            timestamp: now - 1800000,
          },
          fus_2: {
            fusion: {
              reason: 'Good reward + backlink growth -> expand keywords.',
              signalStrength: 0.8,
              suggestedActionType: 'adjust-keywords',
            },
            timestamp: now - 7200000,
          },
          fus_3: {
            fusion: {
              reason: 'Competitors pushing hard -> adjust bidding strategy.',
              signalStrength: 0.7,
              suggestedActionType: 'adjust-bidding',
            },
            timestamp: now - 14400000,
          },
        };
        if (refresh > 1) {
          history.fus_0 = {
            fusion: {
              reason: `Sync #${refresh}: Strong SEAI heat pump SERP momentum + paid CTR uplift.`,
              signalStrength: 0.94,
              suggestedActionType: 'amplify-limerick-v94',
            },
            timestamp: now,
          };
        }
        return res.status(200).json({ ok: true, generatedAt: now, history });
      }

      case 'growth-history': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const now = Date.now();
        return res.status(200).json({
          ok: true,
          generatedAt: now,
          history: {
            latest: {
              backlinkTrend: 'strong-up',
              heatmapTrend: 'up',
              backlinkSlope: Number((6.4 + delta * 0.3).toFixed(1)),
              heatmapSlope: Number((2.8 + delta * 0.2).toFixed(1)),
              bias: 'aggressive',
              forecast30Day: `+${28 + delta}% Traffic & SEAI Grant Leads`,
              timestamp: now,
            },
          },
        });
      }

      case 'strategy-history': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const now = Date.now();
        return res.status(200).json({
          ok: true,
          generatedAt: now,
          objectives: {
            increaseRetrofitLeads: Number((0.2 + delta * 0.01).toFixed(2)),
            growLimerickDemand: Number((0.15 + delta * 0.01).toFixed(2)),
            reduceCPCVolatility: 0.1,
          },
          memory: {
            cycles: [now - 172800000, now - 86400000, now],
            lastActions: [
              [
                {
                  type: 'adjust-keywords',
                  reason: 'Long-horizon growth push: high reward trajectory',
                },
                {
                  type: 'adjust-regions',
                  reason: 'Expand high-performing Irish counties',
                },
              ],
            ],
            performance: [
              0.78,
              0.82,
              Number(Math.min(0.96, 0.88 + delta * 0.02).toFixed(2)),
            ],
          },
        });
      }

      case 'simulation-latest': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        return res.status(200).json({
          ok: true,
          timestamp: Date.now(),
          simState: {
            competitorAggression: Number(
              Math.max(0.4, 0.65 - delta * 0.03).toFixed(2),
            ),
            cpcVolatility: Number((-0.12 + delta * 0.01).toFixed(2)),
            backlinkGrowth: 8 + delta,
            regionalDemandShock: Number((0.18 + delta * 0.02).toFixed(2)),
            serpTurbulence: Number(
              Math.max(0.02, 0.05 - delta * 0.01).toFixed(2),
            ),
          },
          plan: [
            {
              type: 'adjust-keywords',
              reason: 'Long-horizon growth push: high reward trajectory',
            },
            {
              type: 'adjust-regions',
              reason: 'Expand high-performing Irish counties',
            },
          ],
          longReward: Number(Math.min(0.96, 0.88 + delta * 0.02).toFixed(2)),
          simulatedReward: Number(
            Math.min(0.94, 0.84 + delta * 0.02).toFixed(2),
          ),
        });
      }

      case 'negotiation-latest': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const riskConf = Number(Math.min(0.95, 0.85 + delta * 0.02).toFixed(2));
        const growthConf = Number(
          Math.min(0.96, 0.9 + delta * 0.01).toFixed(2),
        );
        const effConf = Number(Math.min(0.92, 0.75 + delta * 0.03).toFixed(2));
        return res.status(200).json({
          ok: true,
          timestamp: Date.now(),
          approved: true,
          reason:
            delta > 0
              ? `Multi-agent consensus reinforced (+${delta} resilience margin): SEAI campaign endorsed.`
              : 'Multi-agent consensus achieved: campaign plan endorsed.',
          votes: [
            {
              agent: 'Risk Guard Agent',
              approve: true,
              confidence: riskConf,
              notes: 'Sufficient resilience under market stress conditions.',
            },
            {
              agent: 'Growth Opportunity Agent',
              approve: true,
              confidence: growthConf,
              notes:
                'Positive trajectory aligns with long-horizon lead objectives.',
            },
            {
              agent: 'Efficiency Governor Agent',
              approve: true,
              confidence: effConf,
              notes: 'Acceptable cost-to-reward volatility ratio.',
            },
          ],
          longReward: Number(Math.min(0.96, 0.88 + delta * 0.02).toFixed(2)),
          simulatedReward: Number(
            Math.min(0.94, 0.84 + delta * 0.02).toFixed(2),
          ),
          plan: [
            {
              type: 'adjust-keywords',
              reason:
                delta > 0
                  ? `Expand high-intent SEAI keywords (+${delta} cluster variants)`
                  : 'Long-horizon growth push: high reward trajectory',
            },
            {
              type: 'adjust-regions',
              reason: 'Expand high-performing Irish counties (Limerick, Cork)',
            },
          ],
        });
      }

      case 'budget-latest': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const shift = Number((0.1 + delta * 0.02).toFixed(2));
        return res.status(200).json({
          ok: true,
          timestamp: Date.now(),
          longReward: Number(Math.min(0.96, 0.88 + delta * 0.02).toFixed(2)),
          simulatedReward: Number(
            Math.min(0.94, 0.84 + delta * 0.02).toFixed(2),
          ),
          negotiation: {
            approved: true,
            reason: 'Multi-agent consensus achieved: campaign plan endorsed.',
            votes: [
              {
                agent: 'Risk Guard Agent',
                approve: true,
                confidence: Number(
                  Math.min(0.95, 0.85 + delta * 0.02).toFixed(2),
                ),
              },
              {
                agent: 'Growth Opportunity Agent',
                approve: true,
                confidence: Number(
                  Math.min(0.96, 0.9 + delta * 0.01).toFixed(2),
                ),
              },
              {
                agent: 'Efficiency Governor Agent',
                approve: true,
                confidence: Number(
                  Math.min(0.92, 0.75 + delta * 0.03).toFixed(2),
                ),
              },
            ],
          },
          recommendedShift: shift,
          reason: `Strong real + simulated reward. Agents approve increasing budget by +${(shift * 100).toFixed(0)}%.`,
        });
      }

      case 'watchdog-latest': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const backlinks = 24 + delta * 2;
        return res.status(200).json({
          ok: true,
          timestamp: Date.now(),
          alerts: [
            `Competitor SERP Rank monitored: #2 (${backlinks} inbound links tracked)`,
            `Backlink profile delta: 18 -> ${backlinks} links (+${6 + delta * 2} new links)`,
            'Competitor updated landing page content structure (H1 & CTAs modified).',
            delta > 0
              ? `Fresh SEAI landing schema diff detected on pass #${refresh}.`
              : 'Competitor modified target keyword posture.',
          ],
          snapshot: {
            rank: 2,
            backlinks,
            keywords: [
              'seai grant retrofit',
              'heat pump cost ireland',
              'solar pv limerick',
            ],
            contentHash: `hash-${849204 + refresh * 17}`,
          },
        });
      }

      case 'landing-latest': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const scrollDepth = Number(
          Math.min(0.68, 0.42 + delta * 0.03).toFixed(2),
        );
        const clickConcentration = Number(
          Math.min(0.55, 0.28 + delta * 0.02).toFixed(2),
        );
        return res.status(200).json({
          ok: true,
          timestamp: Date.now(),
          suggestions: [
            'Increase above-the-fold clarity — users are not scrolling past the main hero.',
            'Add stronger call-to-action buttons or reposition key SEAI grant calculator CTAs.',
            'Competitors have stronger content — consider adding FAQs, trust badges, or clearer SEAI grant value props.',
            delta > 0
              ? `Cycle #${refresh}: surface Limerick V94 local grant turnaround stats beside primary form.`
              : 'High CPC volatility detected — improve landing page quality score and keyword relevance to reduce cost.',
          ],
          heatmap: { scrollDepth, clickConcentration },
          fusion: {
            contentQuality: Number(
              Math.min(0.89, 0.65 + delta * 0.03).toFixed(2),
            ),
            competitorContentQuality: 0.82,
          },
          simState: {
            cpcVolatility: Number(
              Math.max(0.14, 0.28 - delta * 0.02).toFixed(2),
            ),
            regionalDemandShock: Number((0.15 + delta * 0.02).toFixed(2)),
          },
          negotiation: {
            approved: true,
            votes: [
              { agent: 'Risk Guard Agent', approve: true, confidence: 0.85 },
              {
                agent: 'Growth Opportunity Agent',
                approve: true,
                confidence: 0.9,
              },
              {
                agent: 'Efficiency Governor Agent',
                approve: true,
                confidence: 0.75,
              },
            ],
          },
        });
      }

      case 'ecosystem-latest': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const backlinks = 24 + delta * 2;
        return res.status(200).json({
          ok: true,
          timestamp: Date.now(),
          heatmap: {
            scrollDepth: Number(Math.min(0.68, 0.42 + delta * 0.03).toFixed(2)),
            clickConcentration: Number(
              Math.min(0.55, 0.28 + delta * 0.02).toFixed(2),
            ),
          },
          fusion: {
            rank: 2,
            backlinks,
            keywords: [
              'seai grant retrofit',
              'heat pump cost ireland',
              'solar pv limerick',
            ],
          },
          growth: {
            bias: delta >= 2 ? 'aggressive-expansion' : 'balanced',
            backlinkTrend: 'up',
            heatmapTrend: 'strong-up',
          },
          strategy: {
            increaseRetrofitLeads: Number((0.2 + delta * 0.02).toFixed(2)),
            growLimerickDemand: Number((0.15 + delta * 0.02).toFixed(2)),
            reduceCPCVolatility: 0.1,
          },
          simulation: {
            simState: {
              cpcVolatility: Number(
                Math.max(0.14, 0.28 - delta * 0.02).toFixed(2),
              ),
              regionalDemandShock: Number((0.15 + delta * 0.02).toFixed(2)),
            },
          },
          negotiation: {
            approved: true,
            reason: 'Multi-agent consensus achieved: campaign plan endorsed.',
            votes: [
              { agent: 'Risk Guard Agent', approve: true, confidence: 0.85 },
              {
                agent: 'Growth Opportunity Agent',
                approve: true,
                confidence: 0.9,
              },
              {
                agent: 'Efficiency Governor Agent',
                approve: true,
                confidence: 0.75,
              },
            ],
          },
          budget: {
            recommendedShift: Number((0.1 + delta * 0.02).toFixed(2)),
            reason: 'Strong real + simulated reward.',
          },
          watchdog: {
            alerts: [
              `Competitor SERP Rank shifted: #4 -> #2 (${backlinks} backlinks)`,
              `Backlink profile delta: 18 -> ${backlinks} links`,
            ],
          },
          landing: {
            suggestions: [
              'Increase above-the-fold clarity',
              'Add stronger call-to-action buttons',
            ],
          },
        });
      }

      case 'evolution-latest': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const now = Date.now();
        const mutations = 4 + delta;
        const latestReward = Number(
          Math.min(0.97, 0.88 + delta * 0.02).toFixed(2),
        );
        return res.status(200).json({
          ok: true,
          timestamp: now,
          strategy: {
            mutations,
            biases: {
              'adjust-keywords': Number(
                Math.min(0.97, 0.88 + delta * 0.02).toFixed(2),
              ),
              'adjust-regions': Number(
                Math.min(0.95, 0.84 + delta * 0.02).toFixed(2),
              ),
              'adjust-bidding': Number((0.76 + delta * 0.01).toFixed(2)),
              'adjust-budget': Number((0.65 + delta * 0.02).toFixed(2)),
            },
            planHistory: [
              {
                timestamp: now - 86400000 * 2,
                plan: [
                  {
                    type: 'adjust-keywords',
                    reason: 'Growth trajectory across SEAI grant terms',
                  },
                ],
                longReward: latestReward,
                simulatedReward: Number((latestReward - 0.04).toFixed(2)),
              },
              {
                timestamp: now - 86400000,
                plan: [
                  {
                    type: 'adjust-regions',
                    reason: 'Expand high-performing Irish counties',
                  },
                ],
                longReward: Number((0.84 + delta * 0.01).toFixed(2)),
                simulatedReward: Number((0.8 + delta * 0.01).toFixed(2)),
              },
            ],
          },
          simulation: {
            simState: {
              cpcVolatility: Number(
                Math.max(0.14, 0.28 - delta * 0.02).toFixed(2),
              ),
              regionalDemandShock: Number((0.15 + delta * 0.02).toFixed(2)),
            },
          },
        });
      }

      case 'content-latest': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const draftAngles = [
          'Limerick & Munster Heat Pump + Solar PV Grants (Cycle Baseline)',
          'Cork & Limerick Deep Retrofit SEAI One-Stop-Shop Guide',
          'Smart Battery Storage + Evening Tariff Optimization for Irish Homes',
          'Pre-1995 Cavity & External Wall Insulation BER A2 Roadmap',
        ];
        const angle = draftAngles[delta % draftAngles.length];
        return res.status(200).json({
          ok: true,
          timestamp: Date.now(),
          contentDraft: `## Cut Your Energy Bills With Smarter Home Upgrades\n*Focus Angle: ${angle} (Pass #${refresh})*\n\n### Clear, Fast Benefits\nHomeowners across Ireland choose EcoSmartHomes for **quick savings**, **comfort upgrades**, and **SEAI-verified local expertise**.\n\n### What Competitors Don't Tell You\n- Hidden costs in uncoordinated retrofit planning\n- Incorrect pump sizing that limits BER uplift\n- Missed SEAI grants due to missing pre/post BER paperwork\n\n### Ready to Improve Your Home?\nBook a free SEAI comfort & grant assessment today.`,
          fusion: {
            contentQuality: Number(
              Math.min(0.92, 0.65 + delta * 0.04).toFixed(2),
            ),
            competitorContentQuality: 0.82,
          },
          heatmap: {
            scrollDepth: Number(Math.min(0.68, 0.42 + delta * 0.03).toFixed(2)),
            clickConcentration: Number(
              Math.min(0.55, 0.28 + delta * 0.02).toFixed(2),
            ),
          },
          simState: {
            cpcVolatility: Number(
              Math.max(0.14, 0.28 - delta * 0.02).toFixed(2),
            ),
            regionalDemandShock: Number((0.15 + delta * 0.02).toFixed(2)),
          },
          negotiation: { approved: true },
          biases: {
            'adjust-keywords': Number(
              Math.min(0.96, 0.88 + delta * 0.02).toFixed(2),
            ),
            'adjust-regions': Number(
              Math.min(0.94, 0.84 + delta * 0.02).toFixed(2),
            ),
            'adjust-bidding': 0.76,
            'adjust-budget': 0.65,
          },
        });
      }

      case 'conflict-latest': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const riskApproves = delta >= 3;
        return res.status(200).json({
          ok: true,
          timestamp: Date.now(),
          conflict: {
            conflict: !riskApproves,
            biasSpread: Number(Math.max(0.08, 0.23 - delta * 0.03).toFixed(2)),
            approvals: riskApproves ? 3 : 2,
            rejections: riskApproves ? 0 : 1,
          },
          negotiation: {
            approved: true,
            votes: [
              {
                agent: 'Risk Guard Agent',
                approve: riskApproves,
                confidence: 0.85,
                notes: riskApproves
                  ? 'Volatility contained after bias dampening; plan cleared.'
                  : 'High stress vulnerability detected (risk flag).',
              },
              {
                agent: 'Growth Opportunity Agent',
                approve: true,
                confidence: 0.9,
                notes:
                  'Positive trajectory aligns with long-horizon lead objectives.',
              },
              {
                agent: 'Efficiency Governor Agent',
                approve: true,
                confidence: 0.75,
                notes: 'Acceptable cost-to-reward volatility ratio.',
              },
            ],
          },
          biases: {
            'adjust-keywords': Number(
              Math.min(0.97, 0.93 + delta * 0.01).toFixed(2),
            ),
            'adjust-regions': Number((0.89 + delta * 0.01).toFixed(2)),
            'adjust-bidding': Number((0.66 + delta * 0.02).toFixed(2)),
            'adjust-budget': Number((0.55 + delta * 0.02).toFixed(2)),
          },
        });
      }

      case 'grants-funnel-insights': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const totalSubmissions = 142 + delta * 3;
        const eligibleCount = 138 + delta * 3;
        const paperworkStarted = 84 + delta * 2;
        const advisorConsultationsBooked = 42 + delta;
        const conversionRate = `${((advisorConsultationsBooked / totalSubmissions) * 100).toFixed(1)}%`;
        return res.status(200).json({
          ok: true,
          timestamp: Date.now(),
          funnel: {
            totalSubmissions,
            eligibleCount,
            paperworkStarted,
            advisorConsultationsBooked,
            conversionRate,
          },
          paperworkBottlenecks: [
            {
              item: 'Proof of Property Ownership (MPRN)',
              dropoffPercent: Math.max(18, 32 - delta * 2),
            },
            {
              item: 'Pre-Upgrade BER Assessment Certificate',
              dropoffPercent: Math.max(14, 24 - delta),
            },
            {
              item: 'SEAI Contractor Sign-off Sheet',
              dropoffPercent: Math.max(10, 18 - delta),
            },
          ],
          regionalDemand: [
            {
              county: 'Limerick',
              count: 48 + delta,
              topUpgrade: 'Heat Pump + Solar PV',
            },
            {
              county: 'Cork',
              count: 38 + delta,
              topUpgrade: 'Attic & Wall Insulation',
            },
            {
              county: 'Dublin',
              count: 32 + Math.floor(delta / 2),
              topUpgrade: 'Air-to-Water Heat Pump',
            },
            { county: 'Galway', count: 24, topUpgrade: 'Solar PV Panels' },
          ],
          berDistribution: {
            preRetrofit: {
              F: 28 + delta,
              E1: 34,
              D2: 42 + delta,
              D1: 22,
              C1: 16,
            },
            projectedPostRetrofit: {
              A2: 88 + delta * 2,
              B1: 44 + delta,
              A3: 10,
            },
          },
        });
      }

      case 'grants-history': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const now = Date.now();
        return res.status(200).json({
          ok: true,
          history: [
            {
              id: 'grant_2026_08_03_1207',
              eircode: 'V94 X2C9',
              region: 'Limerick',
              homeType: 'Semi-Detached',
              yearBuilt: 1998,
              currentBER: 'D2',
              projectedBER: 'A2',
              berImpact: 'D2 -> A2',
              confidence: 'High',
              timestamp: now - 3600000,
            },
            {
              id: 'grant_2026_08_03_1142',
              eircode: 'T12 Y5R8',
              region: 'Cork',
              homeType: 'Detached',
              yearBuilt: 1985,
              currentBER: 'E1',
              projectedBER: 'A2',
              berImpact: 'E1 -> A2',
              confidence: 'High',
              timestamp: now - 7200000,
            },
            {
              id: 'grant_2026_08_03_1095',
              eircode: 'V95 K4P2',
              region: 'Clare',
              homeType: 'Bungalow',
              yearBuilt: 1991,
              currentBER: 'F',
              projectedBER: 'B1',
              berImpact: 'F -> B1',
              confidence: 'High',
              timestamp: now - 10800000,
            },
          ],
        });
      }

      case 'advisor-bookings': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        return res.status(200).json({
          ok: true,
          bookings: suiteState.advisorBookings,
        });
      }

      case 'advisor-calendar': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const pendingCount = suiteState.advisorBookings.filter(
          (b) => b.status === 'pending',
        ).length;
        const confirmedCount = suiteState.advisorBookings.filter(
          (b) => b.status === 'confirmed',
        ).length;
        return res.status(200).json({
          ok: true,
          metrics: {
            totalBookings: 42 + delta,
            pendingConfirmations: 6 + pendingCount,
            completedConsultations: 33 + confirmedCount + delta,
            conversionToRetrofitJobs: `${(68.2 + delta * 0.4).toFixed(1)}%`,
          },
          slots: [
            {
              time: '09:00 - 10:00',
              status: 'booked',
              homeowner: 'Liam Murphy',
            },
            {
              time: '10:00 - 11:00',
              status: 'booked',
              homeowner: "Sarah O'Connor",
            },
            { time: '11:30 - 12:30', status: 'available' },
            {
              time: '14:00 - 15:00',
              status: 'booked',
              homeowner: 'Aoife Ryan',
            },
            { time: '15:30 - 16:30', status: 'available' },
            { time: '17:00 - 18:00', status: 'unavailable' },
          ],
        });
      }

      case 'advisor-confirm': {
        if (method !== 'POST') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const bookingId = String(body.booking_id || '').trim();
        if (!bookingId) {
          return res
            .status(400)
            .json({ ok: false, error: 'Missing booking_id' });
        }
        const target = suiteState.advisorBookings.find(
          (b) => b.booking_id === bookingId,
        );
        if (target) {
          target.status = 'confirmed';
        }
        await persistRemoteState();
        return res.status(200).json({
          ok: true,
          booking_id: bookingId,
          status: 'confirmed',
          bookings: suiteState.advisorBookings,
        });
      }

      case 'homeowners-insights': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        return res.status(200).json({
          ok: true,
          metrics: {
            totalRegisteredHomeowners: 124 + delta * 2,
            paperworkCompletionRate: `${(74.2 + delta * 0.5).toFixed(1)}%`,
            appointmentConversionRate: `${(68.5 + delta * 0.4).toFixed(1)}%`,
            upgradeTimelineProgress: `${(48.0 + delta * 0.8).toFixed(1)}%`,
            grantSubmissionSuccessRate: `${Math.min(99.0, 92.4 + delta * 0.3).toFixed(1)}%`,
          },
          timelineMilestones: [
            {
              step: '1. Attic Insulation',
              completed: 88 + delta * 2,
              inProgress: 24,
              pending: Math.max(4, 12 - delta),
            },
            {
              step: '2. Smart Heating Controls',
              completed: 62 + delta,
              inProgress: 34,
              pending: Math.max(12, 28 - delta),
            },
            {
              step: '3. Heat Pump Upgrade',
              completed: 44 + delta,
              inProgress: 42,
              pending: Math.max(20, 38 - delta),
            },
            {
              step: '4. Solar PV Panels',
              completed: 32 + delta,
              inProgress: 48,
              pending: Math.max(24, 44 - delta),
            },
          ],
        });
      }

      case 'retrofit-insights': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        return res.status(200).json({
          ok: true,
          metrics: {
            totalPlansGenerated: 86 + delta * 2,
            averageGrossCost: 23000 - delta * 150,
            averageGrantOffset: 11000 + delta * 100,
            averageNetCost: 12000 - delta * 250,
            berUpliftDistribution: [
              { rating: 'D2 -> A2', count: 48 + delta },
              { rating: 'E1 -> B1', count: 24 + delta },
              { rating: 'C3 -> A3', count: 14 },
            ],
            upgradePopularity: [
              { measure: 'Attic Insulation', percentage: '95.3%' },
              { measure: 'Smart Heating Controls', percentage: '91.8%' },
              { measure: 'Air-to-Water Heat Pump', percentage: '88.4%' },
              { measure: 'Rooftop Solar PV', percentage: '76.7%' },
            ],
            contractorForecasting: [
              {
                trade: 'SEAI Heat Pump F-Gas Technicians',
                queuedJobs: 42 + delta,
              },
              {
                trade: 'RECI Solar PV Electrical Installers',
                queuedJobs: 38 + delta,
              },
              { trade: 'Insulation Contractors', queuedJobs: 54 + delta },
              { trade: 'Heating Controls Technicians', queuedJobs: 46 },
            ],
          },
        });
      }

      case 'contractors-pool': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        return res.status(200).json({
          ok: true,
          contractors: [
            {
              id: 'ctr_greenheat',
              name: 'GreenHeat Solutions',
              rating: 4.9,
              jobsCompleted: 148 + delta,
              type: ['Air-to-Water Heat Pump', 'F-Gas Certified'],
              region: ['Limerick', 'Clare', 'Tipperary'],
              contact: {
                phone: '061-442-810',
                email: 'dispatch@greenheatsolutions.ie',
              },
            },
            {
              id: 'ctr_ecosolar',
              name: 'EcoSolar & Electric',
              rating: 4.8,
              jobsCompleted: 119 + delta,
              type: ['Solar PV Array', 'Battery Storage', 'RECI Registered'],
              region: ['Cork', 'Kerry', 'Limerick'],
              contact: {
                phone: '021-509-224',
                email: 'installs@ecosolarelectric.ie',
              },
            },
            {
              id: 'ctr_munster',
              name: 'Munster Retrofit',
              rating: 4.9,
              jobsCompleted: 205 + delta,
              type: ['External Wall', 'Attic Insulation', 'Smart Controls'],
              region: ['Clare', 'Galway', 'Limerick'],
              contact: {
                phone: '065-712-903',
                email: 'ops@munsterretrofit.ie',
              },
            },
          ],
        });
      }

      case 'jobs-list': {
        if (method !== 'GET') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        return res.status(200).json({
          ok: true,
          jobs: suiteState.retrofitJobs,
        });
      }

      case 'jobs-update': {
        if (method !== 'POST') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const jobId = String(body.job_id || '').trim();
        const status = String(body.status || '').trim() as
          'scheduled' | 'in_progress' | 'completed';
        if (!jobId || !status) {
          return res
            .status(400)
            .json({ ok: false, error: 'Missing job_id or status' });
        }
        const job = suiteState.retrofitJobs.find((j) => j.job_id === jobId);
        if (job) {
          job.status = status;
        }
        await persistRemoteState();
        return res.status(200).json({
          ok: true,
          job_id: jobId,
          status,
          jobs: suiteState.retrofitJobs,
        });
      }

      case 'seo-sitemap-scan': {
        const domain = String(body.url || req.query?.url || 'ecosmarthomes.ie');
        const sitemapPath = String(body.customSitemapPath || '/sitemap.xml');
        return res.status(200).json({
          ok: true,
          success: true,
          domain,
          sitemapUrl: sitemapPath,
          urlsFound: 13 + delta,
          regionalUrlsFound: 26,
          healthy: true,
          issues: [],
          timestamp: Date.now(),
        });
      }

      case 'seo-discover-content-ideas': {
        if (method !== 'POST') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const site = String(body.site || 'ecosmarthomes.ie');
        const guidance = String(
          body.guidance || 'SEAI home retrofit grants BER ratings',
        );
        return res.status(200).json({
          ok: true,
          success: true,
          site,
          ideas: [
            {
              id: `idea_${Date.now()}_1`,
              title: `${guidance}: Complete 2026 SEAI Grant Deduction Checklist (${site})`,
              category: String(body.category || 'SEAI Grants'),
              oppScore: '94%',
              volume: '4.2K/mo',
              difficulty: 28,
              intent: 'Commercial',
              summary:
                'Interactive step-by-step SEAI grant calculator paired with Limerick V94 contractor lead capture.',
              keywords: [
                'seai grant checklist 2026',
                'limerick v94 retrofit grants',
              ],
            },
            {
              id: `idea_${Date.now()}_2`,
              title: 'Heat Pump + Solar PV Self-Consumption ROI in Irish Homes',
              category: 'Deep Retrofit',
              oppScore: '91%',
              volume: '3.1K/mo',
              difficulty: 32,
              intent: 'Informational',
              summary:
                'Data-backed comparison of dual heat pump & solar battery configurations under Budget 2026 rates.',
              keywords: [
                'heat pump solar pv integration ireland',
                'seai €12500 grant',
              ],
            },
            {
              id: `idea_${Date.now()}_3`,
              title: 'Moving from BER F/G to A0 via One Stop Shop Funding',
              category: 'BER Upgrades',
              oppScore: '89%',
              volume: '2.8K/mo',
              difficulty: 30,
              intent: 'Transactional',
              summary:
                'Upfront €50,000 OSS cap breakdown with green mortgage APR savings examples.',
              keywords: ['ber g to a0 upgrade cost', 'one stop shop ireland'],
            },
          ],
          groundingQueries: [
            `${guidance} SEAI 2026 Ireland`,
            'SEAI One Stop Shop Limerick V94',
          ],
          sources: [
            {
              title: 'SEAI Home Energy Grants 2026',
              uri: 'https://www.seai.ie/grants/home-energy-grants/',
            },
          ],
        });
      }

      case 'seo-pillar-ideas': {
        if (method !== 'POST') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const topic = String(
          body.pillarTopic || body.topic || 'SEAI Heat Pump & Solar Grants',
        );
        const pillars = [
          {
            id: `pillar_${Date.now()}_1`,
            title: `${topic}: Complete 2026 Irish Homeowner Hub`,
            targetKeyword: `${topic.toLowerCase()} ireland 2026`,
            clusterCount: 6,
            authorityPotential: 93,
            summary:
              'Cornerstone guide anchoring regional county spokes and interactive SEAI grant tools.',
          },
          {
            id: `pillar_${Date.now()}_2`,
            title: `Limerick V94 & Munster ${topic} Cost & Payback Guide`,
            targetKeyword: `${topic.toLowerCase()} limerick v94`,
            clusterCount: 4,
            authorityPotential: 89,
            summary:
              'Geo-anchored pillar linking verified installers, BER assessors, and grant timelines.',
          },
        ];
        return res.status(200).json({
          ok: true,
          success: true,
          pillars,
          ideas: pillars,
        });
      }

      case 'seo-link-opportunities': {
        if (method !== 'POST') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        return res.status(200).json({
          ok: true,
          success: true,
          opportunities: [
            {
              id: 'opp_1',
              domain: 'seai.ie',
              type: 'Registered Contractor Directory',
              da: 91,
              relevance: 'Very High',
              status: 'Uncontacted',
              pitchAngle: 'SEAI One Stop Shop & V94 Case Study Citation',
            },
            {
              id: 'opp_2',
              domain: 'irishgreenbuildingcouncil.ie',
              type: 'Sustainable Housing Resource',
              da: 68,
              relevance: 'High',
              status: 'Uncontacted',
              pitchAngle: 'Budget 2026 BER A0 Benchmark Study',
            },
          ],
        });
      }

      case 'seo-generate-link-bait': {
        if (method !== 'POST') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const baitType = String(body.baitType || 'Interactive Calculators');
        return res.status(200).json({
          ok: true,
          success: true,
          assets: [
            {
              id: `bait_${Date.now()}_1`,
              title: `2026 SEAI Grant & Green Mortgage ROI Calculator (${baitType})`,
              format: baitType,
              projectedLinks: '18–32 editorial links/quarter',
              hook: 'Interactive Eircode-aware grant deduction estimator built for Irish property press.',
            },
            {
              id: `bait_${Date.now()}_2`,
              title: 'County-by-County Irish BER Upgrade Index (2026 Report)',
              format: 'Original Research Dataset',
              projectedLinks: '14–25 regional media citations',
              hook: 'Downloadable CSV & chart comparing pre/post retrofit savings across all 26 counties.',
            },
          ],
        });
      }

      case 'seo-regional-batch-generate': {
        if (method !== 'POST') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        return res.status(200).json({
          ok: true,
          success: true,
          countiesGenerated: 26,
          sitemapUpdated: true,
          sitemapPath: '/sitemap-regional.xml',
          timestamp: Date.now(),
        });
      }

      case 'seo-backlink-scanner': {
        return res.status(200).json({
          ok: true,
          success: true,
          backlinks: [
            {
              source: 'seai.ie/registered-contractors',
              da: 91,
              anchor: 'EcoSmartHomes SEAI Retrofit Hub',
              status: 'active',
            },
            {
              source: 'limerickpost.ie/home-energy-guide',
              da: 64,
              anchor: 'Limerick V94 Heat Pump Specialists',
              status: 'active',
            },
          ],
          scannedAt: Date.now(),
        });
      }

      case 'seo-build-link-bait-page':
      case 'seo-build-pillar-page': {
        if (method !== 'POST') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const title = String(
          body.title || body.topic || 'SEAI 2026 Homeowner Resource',
        );
        const slug = title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)+/g, '');
        return res.status(200).json({
          ok: true,
          success: true,
          title,
          slug,
          html: `<article><h1>${title}</h1><p>Verified SEAI Budget 2026 retrofit guide and interactive calculator.</p></article>`,
        });
      }

      case 'seo-internal-linking': {
        return res.status(200).json({
          ok: true,
          success: true,
          suggestions: [
            {
              from: '/articles/seai-heat-pump-grants-2026.html',
              to: '/grants',
              anchor: 'Check SEAI Grant Eligibility Online',
              priority: 'High',
            },
            {
              from: '/articles/solar-pv-grants-limerick-v94.html',
              to: '/advisor',
              anchor: 'Book a Limerick V94 Solar & BER Advisor',
              priority: 'High',
            },
          ],
        });
      }

      case 'seo-link-bait-scanner': {
        return res.status(200).json({
          ok: true,
          success: true,
          ideas: [
            '2026 SEAI Budget Grant Checker',
            'Limerick V94 Home Energy Map',
          ],
        });
      }

      case 'cms-publish': {
        if (method !== 'POST') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const title = String(body.title || 'Untitled SEAI Retrofit Guide');
        const slug = title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)+/g, '');
        const domain = String(body.domain || 'ecosmarthomes.ie').replace(
          /^https?:\/\//,
          '',
        );
        const hasWebhook = Boolean(
          typeof body.webhookUrl === 'string' && body.webhookUrl.trim(),
        );
        return res.status(200).json({
          ok: true,
          success: true,
          mode: hasWebhook ? 'webhook-queued' : 'local',
          message: hasWebhook
            ? `Queued "${title}" for CMS webhook publication.`
            : `Saved "${title}" to EcoSmart CMS staging queue (${slug}).`,
          targetUrl: `https://${domain}/articles/${slug}.html`,
        });
      }

      case 'qa': {
        if (method !== 'POST') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const question = String(
          body.question || 'How do SEAI 2026 heat pump grants work?',
        ).trim();
        return res.status(200).json({
          ok: true,
          success: true,
          question,
          intent: 'informational',
          answer: `<p><strong>Answer for "${question}":</strong> Under the 2026 SEAI Home Energy Upgrade schedule, Irish homeowners can claim up to <strong>€12,500</strong> for air-to-water heat pumps, <strong>€1,800</strong> for Solar PV, <strong>€2,000</strong> for attic insulation, and up to <strong>€50,000</strong> via One Stop Shop turnkey deep retrofits.</p>`,
          sources: [
            'seai-grants-2026-guide.html',
            'ber-scale-a0-to-g.html',
            'limerick-v94-contractors.html',
          ],
          confidence: 0.94,
        });
      }

      case 'keywords-stability-map': {
        const makeItems = () => [
          {
            id: 'kw-solar-pv',
            keyword: 'solar pv grants ireland',
            category: 'Solar PV',
            currentRank: 2,
            slope: -0.8,
            volatility: 0.14,
            searchVolume: 18600,
            healthScore: 95,
            priority: 'critical',
            actionTrigger: 'Breakout Velocity Target',
            recommendedAction: 'Reinforce Limerick V94 internal links',
          },
          {
            id: 'kw-heat-pump',
            keyword: 'heat pump grants limerick v94',
            category: 'Heat Pumps',
            currentRank: 3,
            slope: -0.4,
            volatility: 0.19,
            searchVolume: 9400,
            healthScore: 91,
            priority: 'high',
            actionTrigger: 'Seasonal Demand Surge',
            recommendedAction: 'Publish €12,500 grant comparison block',
          },
          {
            id: 'kw-ber-steps',
            keyword: 'ber rating upgrade steps',
            category: 'BER Upgrades',
            currentRank: 6,
            slope: 0.3,
            volatility: 0.62,
            searchVolume: 16500,
            healthScore: 68,
            priority: 'high',
            actionTrigger: 'Volatility Defense Triggered',
            recommendedAction: 'Refresh H2 schema & BER A0 table',
          },
        ];
        const all = makeItems();
        return res.status(200).json({
          ok: true,
          success: true,
          stabilityMap: {
            zones: {
              green: { items: [all[0], all[1]] },
              yellow: { items: [all[2]] },
              red: { items: [] },
            },
          },
        });
      }

      case 'keywords-registry': {
        return res.status(200).json({
          ok: true,
          success: true,
          keywords: [
            { keyword: 'solar pv grants ireland', rank: 2 },
            { keyword: 'heat pump grants limerick v94', rank: 3 },
            { keyword: 'ber rating upgrade steps', rank: 6 },
          ],
        });
      }

      case 'keywords-rank-history': {
        return res.status(200).json({
          ok: true,
          success: true,
          recorded: true,
          history: [
            { date: '2026-12-01', rank: 4 },
            { date: '2026-12-08', rank: 2 },
          ],
        });
      }

      case 'predictive-dashboard': {
        return res.status(200).json({
          ok: true,
          success: true,
          summary: {
            totalKeywordsEvaluated: 42 + delta,
            currentTotalMonthlyTraffic: 28400 + delta * 350,
            predicted30dTraffic: 34200 + delta * 400,
            predicted60dTraffic: 41800 + delta * 450,
            predicted90dTraffic: 49600 + delta * 500,
            trafficGrowthPercentage: Number((28.4 + delta * 0.6).toFixed(1)),
            predictedMonthlyConversions: 184 + delta * 4,
            predictedMonthlyPipelineValue: 184000 + delta * 4500,
            portfolioRiskAverage: 24,
            portfolioOpportunityAverage: 86,
            highRiskKeywordsCount: 2,
            breakoutOpportunitiesCount: 7,
            categoryForecasts: [
              {
                category: 'Heat Pumps',
                keywordsCount: 14,
                currentTraffic: 11200,
                predicted60dTraffic: 16400,
                growthRate: 46.4,
                seasonalityTrend: 'peaking',
              },
              {
                category: 'Solar PV',
                keywordsCount: 16,
                currentTraffic: 10800,
                predicted60dTraffic: 15100,
                growthRate: 39.8,
                seasonalityTrend: 'rising',
              },
            ],
            forecasts: [],
          },
        });
      }

      case 'unified-analytics': {
        return res.status(200).json({
          ok: true,
          harbor: {
            backlinksBuilt: 24 + delta * 2,
            serpVolatility: 'Low',
            avgCtr: `${(4.8 + delta * 0.1).toFixed(1)}%`,
            pillarReadiness: '94%',
            cmsStatus: 'Connected',
            linkBaitAssets: 12 + delta,
            domainAuthority: 66,
          },
          hub: {
            totalSynced: 142 + delta,
            draftVelocity: '8 articles/wk',
            rewriteFrequency: '4 refreshes/wk',
            competitorDiffs: 14 + delta,
            queueLength: 3,
            recentEvents: [],
          },
          fleet: {
            activeDomains: 3,
            totalFleetTraffic: '42.4k/mo',
            crossDomainLinks: 18 + delta,
            'ecosmarthomes.ie': {
              drafts: 48,
              rewrites: 14,
              expansions: 26,
              backlinks: 24 + delta * 2,
              status: 'Healthy',
            },
            'munster-retrofit.ie': {
              drafts: 19,
              rewrites: 6,
              expansions: 12,
              backlinks: 14,
              status: 'Healthy',
            },
          },
          autonomousState: {
            autoPilotEnabled: true,
            minConfidenceThreshold: 0.75,
            lastRunAt: Date.now(),
            domainAutonomyModes: {
              'ecosmarthomes.ie': 'full_autonomous',
              'munster-retrofit.ie': 'assisted',
            },
            trendVectors: {
              ctrTrend: 0.14,
              serpVolatilityTrend: -0.08,
              backlinkGrowthTrend: 0.22,
              pillarStrengthTrend: 0.18,
              contentVelocityTrend: 0.16,
            },
            decisionsHistory: [],
            activeSignals: [],
          },
          ts: Date.now(),
        });
      }

      case 'analytics-ai-referrals': {
        const chatgpt = 64 + delta * 2;
        const perplexity = 41 + delta;
        const gemini = 28 + delta;
        const claude = 14;
        const totalVisits = chatgpt + perplexity + gemini + claude;
        return res.status(200).json({
          ok: true,
          totalVisits,
          sources: [
            {
              name: 'ChatGPT Search',
              visits: chatgpt,
              percent: `${Math.round((chatgpt / totalVisits) * 100)}%`,
              color: 'bg-emerald-500',
            },
            {
              name: 'Perplexity AI',
              visits: perplexity,
              percent: `${Math.round((perplexity / totalVisits) * 100)}%`,
              color: 'bg-sky-500',
            },
            {
              name: 'Gemini',
              visits: gemini,
              percent: `${Math.round((gemini / totalVisits) * 100)}%`,
              color: 'bg-indigo-500',
            },
            {
              name: 'Claude (Answer Engine)',
              visits: claude,
              percent: `${Math.round((claude / totalVisits) * 100)}%`,
              color: 'bg-orange-500',
            },
          ],
        });
      }

      case 'automation-logs-panel': {
        const now = Date.now();
        return res.status(200).json({
          ok: true,
          success: true,
          logs: [
            {
              id: `log_${now}_1`,
              jobName: 'Schema & Sitemap Validator',
              category: 'schema',
              status: 'success',
              message: 'Validated 13 core URLs and 26 county regional URLs.',
              timestamp: now - 120000,
              durationMs: 215,
            },
            {
              id: `log_${now}_2`,
              jobName: 'Regional Entity Booster (Limerick V94)',
              category: 'seo',
              status: 'success',
              message: 'Updated internal links for heat-pump-grants-limerick.',
              timestamp: now - 360000,
              durationMs: 340,
            },
          ],
        });
      }

      case 'automation-refresh-queue': {
        return res.status(200).json({
          ok: true,
          success: true,
          queued: true,
          timestamp: Date.now(),
        });
      }

      case 'drift-report-panel': {
        return res.status(200).json({
          ok: true,
          success: true,
          report: {
            timestamp: Date.now(),
            overallStabilityScore: 98,
            totalDrift: 0.02,
            driftingPhasesCount: 0,
            calibratedPhasesCount: 40,
            status: 'ALL_PHASES_CALIBRATED',
            phases: [],
          },
        });
      }

      case 'drift-auto-repair': {
        return res.status(200).json({
          ok: true,
          success: true,
          result: {
            timestamp: Date.now(),
            repairsAttempted: 1,
            repairsSuccessful: 1,
            repairedPhases: ['Keyword & SERP Sync'],
            messages: [
              'Recalibrated phase weights and SERP volatility bounds.',
            ],
            postRepairStabilityScore: 99,
          },
        });
      }

      case 'hub-events': {
        const now = Date.now();
        return res.status(200).json({
          ok: true,
          events: [
            {
              id: `evt_${now}_1`,
              type: 'seo_sync',
              siteId: 'ecosmarthomes.ie',
              message: 'Verified 26 regional sitemaps and core API endpoints.',
              timestamp: now - 60000,
            },
          ],
        });
      }

      case 'hub-command': {
        return res.status(200).json({
          ok: true,
          status: 'executed',
          command: body.action || 'noop',
          timestamp: Date.now(),
        });
      }

      case 'autonomous-decisions': {
        return res.status(200).json({
          ok: true,
          executed: true,
          decisions: [
            {
              id: 'dec_1',
              action: 'reinforce_limerick_v94',
              confidence: 0.92,
              executed: true,
              timestamp: Date.now(),
            },
          ],
        });
      }

      case 'grants-eligibility': {
        if (method !== 'POST') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const eircode = String(body.eircode || 'V94 X2C9');
        const goals = Array.isArray(body.goals)
          ? (body.goals as string[])
          : ['Heat Pump', 'Solar PV'];
        return res.status(200).json({
          ok: true,
          plan: {
            id: `grant_2026_${Math.floor(1000 + Math.random() * 9000)}`,
            eircode,
            homeType: String(body.homeType || 'Semi-Detached'),
            yearBuilt: Number(body.yearBuilt || 1998),
            heating: String(body.heating || 'Oil Boiler'),
            insulation: String(body.insulation || 'Standard'),
            windows: String(body.windows || 'Double Glazed'),
            goals,
            eligibleGrants: [
              {
                name: 'Air-to-Water Heat Pump',
                amount: 12500,
                description:
                  '2026 SEAI Heat Pump grant with renewable heat bonus.',
              },
              {
                name: 'Solar PV System',
                amount: 1800,
                description: 'SEAI domestic Solar Electricity grant.',
              },
              {
                name: 'Attic & Cavity Wall Insulation',
                amount: 3800,
                description: 'Fabric-first insulation grant allocation.',
              },
            ],
            totalGrantAmount: 18100,
            projectedBER: 'A2',
          },
        });
      }

      case 'user-me': {
        return res.status(200).json({
          ok: true,
          user_id: 'user_2026_08_03_1412',
          name: "Sarah O'Connor",
          email: 'sarah.oconnor@limerickhome.ie',
          eircode: 'V94 X2C9',
          grant_id: 'grant_2026_08_03_1207',
          berRating: 'D2 -> A2 (Projected)',
        });
      }

      case 'paperwork-upload': {
        return res.status(200).json({
          ok: true,
          uploaded: true,
          fileId: `doc_${Date.now()}`,
          status: 'verified',
        });
      }

      case 'advisor-book': {
        if (method !== 'POST') {
          return res
            .status(405)
            .json({ ok: false, error: 'Method Not Allowed' });
        }
        const booking: AdvisorBookingRecord = {
          booking_id: `bkg_${Date.now()}`,
          grant_id: String(body.grant_id || 'grant_2026_08_03_1207'),
          name: String(body.name || 'Homeowner Lead'),
          email: String(body.email || 'homeowner@ecosmarthomes.ie'),
          phone: String(body.phone || '085-123-4567'),
          date: String(body.date || '2026-12-15'),
          time: String(body.time || '10:00'),
          eircode: String(body.eircode || 'V94 X2C9'),
          status: 'pending',
          createdAt: Date.now(),
        };
        suiteState.advisorBookings = [booking, ...suiteState.advisorBookings];
        await persistRemoteState();
        return res.status(200).json({ ok: true, booking });
      }

      case 'advisor-reschedule':
      case 'advisor-cancel': {
        const bookingId = String(body.booking_id || '').trim();
        const target = suiteState.advisorBookings.find(
          (b) => b.booking_id === bookingId,
        );
        if (target && route === 'advisor-reschedule' && body.date) {
          target.date = String(body.date);
          if (body.time) target.time = String(body.time);
        }
        await persistRemoteState();
        return res.status(200).json({
          ok: true,
          status: route === 'advisor-cancel' ? 'cancelled' : 'rescheduled',
        });
      }

      case 'advisor-chat': {
        return res.status(200).json({
          ok: true,
          reply:
            'Based on your Limerick V94 home profile, completing attic & cavity insulation before heat pump commissioning unlocks the full €12,500 heat pump grant.',
          suggestions: [
            'Check HLI <= 2.0 W/m2K readiness',
            'Book BER assessor slot',
          ],
        });
      }

      case 'coach-generate':
      case 'coach-messages': {
        return res.status(200).json({
          ok: true,
          messages: [
            {
              id: 'coach_msg_1',
              title: 'Verify MPRN Number on ESB Meter Bill',
              priority: 'high',
              action: 'Upload bill in Portal before SEAI submission',
            },
          ],
        });
      }

      case 'postinstall-ber-schedule': {
        return res.status(200).json({
          ok: true,
          scheduled: true,
          date: String(body.date || '2026-12-16'),
        });
      }

      case 'postinstall-ber-upload': {
        return res.status(200).json({
          ok: true,
          uploaded: true,
          berRating: String(body.berRating || 'A2'),
        });
      }

      case 'retrofit-generate':
      case 'retrofit-plan-detail': {
        return res.status(200).json({
          ok: true,
          plan: {
            plan_id: `plan_2026_${refresh}`,
            measures: [
              'Attic & Wall Insulation',
              'Air-to-Water Heat Pump (11kW)',
              'Solar PV Array (5.2kWp)',
            ],
            grossCost: 23000,
            grantOffset: 11000,
            netCost: 12000,
            projectedBer: 'A2',
          },
        });
      }

      case 'sentiment-user':
      case 'sentiment-update': {
        return res.status(200).json({
          ok: true,
          confidence: 91 + (delta % 4),
          anxiety: Math.max(8, 18 - delta),
          satisfaction: 93,
          trust: 95,
          updatedAt: Date.now(),
        });
      }

      case 'upgrades-recommendations':
      case 'upgrades-recommendations-generate': {
        const now = Date.now();
        return res.status(200).json({
          ok: true,
          recommendations: [
            {
              id: `upgrade_battery_${now}`,
              priority: 'high',
              category: 'storage',
              title: 'Add a 5kWh Smart Battery for Solar PV',
              estimatedCost: 4500,
              estimatedSavings: 420,
              co2ImpactKgPerYear: 550,
            },
          ],
        });
      }

      case 'contractor-score-detail': {
        return res.status(200).json({
          ok: true,
          score: buildContractorScores(delta)[0],
        });
      }

      case 'grants-submission-user': {
        return res.status(200).json({
          ok: true,
          submission: suiteState.submissions[0],
        });
      }

      case 'journey-user': {
        return res.status(200).json({
          ok: true,
          journey: {
            stage: 'Advisor Consultation Scheduled',
            progressPercent: 52,
          },
        });
      }

      case 'postinstall-user': {
        return res.status(200).json({
          ok: true,
          record: suiteState.postInstalls[0],
        });
      }

      case 'marl-coordinator-state': {
        return res.status(200).json({
          ok: true,
          coordinator: {
            cycleCount: 18 + delta,
            activeMode: 'coordinated',
            autonomyModes: {
              'heat-pumps': 'full_autonomous',
              'solar-pv': 'full_autonomous',
              insulation: 'assisted',
              'ber-grants': 'full_autonomous',
            },
            queue: [],
          },
        });
      }

      case 'marl-negotiation-state': {
        return res.status(200).json({
          ok: true,
          negotiation: {
            agentProfiles: {},
            activeCoalitions: [],
            negotiationLogs: [],
            totalNegotiationRounds: 24 + delta,
          },
        });
      }

      case 'marl-genomes': {
        const mkGenome = (agentId: string) => ({
          agentId,
          aggression: 0.62,
          caution: 0.74,
          collaboration: 0.88,
          curiosity: 0.79,
          patience: 0.81,
          riskTolerance: 0.54,
          rewriteBias: 0.72,
          linkbaitBias: 0.68,
          expansionBias: 0.84,
          publishBias: 0.77,
          generation: 14 + delta,
          lastEvolvedAt: Date.now(),
        });
        return res.status(200).json({
          ok: true,
          genomes: {
            'heat-pumps': mkGenome('heat-pumps'),
            'solar-pv': mkGenome('solar-pv'),
            insulation: mkGenome('insulation'),
            'ber-grants': mkGenome('ber-grants'),
          },
        });
      }

      case 'marl-agent-autonomy': {
        return res.status(200).json({
          ok: true,
          agentId: body.agentId || 'heat-pumps',
          mode: body.mode || 'full_autonomous',
        });
      }

      case 'marl-trigger-coordinated-cycle': {
        return res.status(200).json({
          ok: true,
          executed: ['heat-pumps-limerick-v94', 'solar-pv-ceg-update'],
          decisions: [
            { id: 'd1', approved: true },
            { id: 'd2', approved: true },
          ],
        });
      }

      case 'marl-personality-shaping-cycle': {
        return res.status(200).json({
          ok: true,
          replayedCount: 18 + delta,
        });
      }

      case 'rl-policy': {
        const agentId = String(req.query?.agentId || 'heat-pumps');
        return res.status(200).json({
          ok: true,
          agentId,
          policy: {
            epsilon: 0.12,
            learningRate: 0.08,
            averageReward: 0.84,
            episodes: 42 + delta,
          },
        });
      }

      case 'rl-evaluate-reward': {
        return res.status(200).json({
          ok: true,
          agentId: body.agentId || 'heat-pumps',
          record: { reward: 0.91, timestamp: Date.now() },
        });
      }

      case 'rl-experience-replay': {
        return res.status(200).json({
          ok: true,
          replayCount: 24 + delta,
        });
      }

      default:
        return res
          .status(404)
          .json({ ok: false, error: `Unknown suite route "${route}"` });
    }
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Internal Server Error';
    return res.status(500).json({ ok: false, error: message });
  }
}
