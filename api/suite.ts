import type { VercelRequest, VercelResponse } from '@vercel/node';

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
  };
  return map[url] || '';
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
        return res.status(200).json(suiteState.orchestrator);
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
