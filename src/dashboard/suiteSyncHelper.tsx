import { ContractorScoreRecord } from '../logic/contractors/contractorScoresEngine';

const REFRESH_DELTAS = [0, 1, 2, 3, 2, 1];

export function getRefreshDelta(syncCount: number): number {
  if (syncCount <= 1) return 0;
  return REFRESH_DELTAS[((syncCount - 2) % (REFRESH_DELTAS.length - 1)) + 1];
}

export function SyncStatusBadge({
  syncCount,
  lastSyncedAt,
  source,
}: {
  syncCount: number;
  lastSyncedAt: number;
  source: 'live' | 'fallback';
}) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-400">
      <span className="px-2 py-0.5 rounded-md bg-slate-950/80 border border-white/10 text-emerald-300">
        Sync #{syncCount}
      </span>
      <span>
        • Updated{' '}
        {new Date(lastSyncedAt).toLocaleTimeString('en-IE', {
          hour12: false,
        })}
      </span>
      <span className="px-2 py-0.5 rounded-md bg-slate-950/80 border border-white/10 text-slate-300">
        {source === 'live' ? 'Live Telemetry' : 'Local Fallback'}
      </span>
    </div>
  );
}

const STORAGE_PREFIX = 'ecosmart_suite_v1:';

export function loadPersistedState<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return fallback;
    }
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function savePersistedState<T>(key: string, value: T): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    window.localStorage.setItem(
      `${STORAGE_PREFIX}${key}`,
      JSON.stringify(value),
    );
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function buildFallbackContractorRecords(
  delta = 0,
): ContractorScoreRecord[] {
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
