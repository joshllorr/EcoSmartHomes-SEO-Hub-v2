/**
 * src/dashboard/ContractorScoreInsightsDashboard.tsx
 *
 * Phase 33 Advanced Contractor Quality Score Insights & Analytics Console
 * Route: /dashboard/contractors/insights (p33_contractor_insights)
 */

import { useEffect, useState } from 'react';
import {
  Award,
  ShieldCheck,
  RefreshCw,
  Star,
  TrendingUp,
  AlertTriangle,
  Users,
  BarChart3,
  ChevronRight,
} from 'lucide-react';
import { apiGet } from '../hooks/useApi';
import { ContractorScoreRecord } from '../logic/contractors/contractorScoresEngine';
import {
  buildFallbackContractorRecords,
  getRefreshDelta,
  SyncStatusBadge,
} from './suiteSyncHelper';

interface ScoreInsights {
  count: number;
  avgScore: number;
  eliteCount: number;
  riskyCount: number;
  scoreDistribution: Record<string, number>;
}

function computeInsightsFromRecords(
  records: ContractorScoreRecord[],
): ScoreInsights {
  if (records.length === 0) {
    return {
      count: 0,
      avgScore: 0,
      eliteCount: 0,
      riskyCount: 0,
      scoreDistribution: {
        '90-100': 0,
        '75-89': 0,
        '60-74': 0,
        '40-59': 0,
        '0-39': 0,
      },
    };
  }
  const avgScore = Math.round(
    records.reduce((sum, r) => sum + r.score, 0) / records.length,
  );
  const eliteCount = records.filter((r) => r.score >= 90).length;
  return {
    count: records.length,
    avgScore,
    eliteCount,
    riskyCount: records.filter((r) => r.score < 60).length,
    scoreDistribution: {
      '90-100': eliteCount,
      '75-89': records.filter((r) => r.score >= 75 && r.score < 90).length,
      '60-74': records.filter((r) => r.score >= 60 && r.score < 75).length,
      '40-59': records.filter((r) => r.score >= 40 && r.score < 60).length,
      '0-39': records.filter((r) => r.score < 40).length,
    },
  };
}

export default function ContractorScoreInsightsDashboard() {
  const [records, setRecords] = useState<ContractorScoreRecord[]>(() =>
    buildFallbackContractorRecords(0),
  );
  const [insights, setInsights] = useState<ScoreInsights>(() =>
    computeInsightsFromRecords(buildFallbackContractorRecords(0)),
  );
  const [loading, setLoading] = useState(false);
  const [syncCount, setSyncCount] = useState(1);
  const [lastSyncedAt, setLastSyncedAt] = useState(() => Date.now());
  const [dataSource, setDataSource] = useState<'live' | 'fallback'>('fallback');

  const fetchInsights = async (nextSync = syncCount, isManual = false) => {
    const delta = getRefreshDelta(nextSync);
    const fallbackRecords = buildFallbackContractorRecords(delta);
    try {
      setLoading(true);
      const res = await apiGet(`/api/contractors/scores?refresh=${nextSync}`);
      if (Array.isArray(res)) {
        setRecords(res);
        setDataSource('live');
      } else if (res && res.records) {
        setRecords(res.records);
        setDataSource('live');
      } else {
        setRecords(fallbackRecords);
        setDataSource('fallback');
      }

      const insRes = await apiGet(
        `/api/contractors/scores/insights?refresh=${nextSync}`,
      );
      if (insRes && insRes.count !== undefined) {
        setInsights(insRes);
      } else {
        setInsights(computeInsightsFromRecords(fallbackRecords));
      }
    } catch (err) {
      console.warn(
        'Backend unavailable, using demonstration contractor score insights:',
        err,
      );
      setRecords(fallbackRecords);
      setInsights(computeInsightsFromRecords(fallbackRecords));
      setDataSource('fallback');
    } finally {
      if (isManual) setSyncCount(nextSync);
      setLastSyncedAt(Date.now());
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInsights(1, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex flex-col gap-5 text-left font-sans">
      {/* Top Banner */}
      <div className="glass-card p-6 border border-emerald-500/20 rounded-2xl bg-slate-900/80 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <span className="text-[10px] uppercase font-mono text-emerald-400 font-bold tracking-wider">
            Phase 33 Advanced Quality Score Insights
          </span>
          <h2 className="text-xl font-bold text-white mt-0.5">
            Contractor Market Health & Performance Distribution
          </h2>
          <SyncStatusBadge
            syncCount={syncCount}
            lastSyncedAt={lastSyncedAt}
            source={dataSource}
          />
        </div>

        <button
          onClick={() => fetchInsights(syncCount + 1, true)}
          disabled={loading}
          className="px-4 py-2 bg-slate-950/80 border border-white/10 text-xs font-mono font-bold text-slate-300 hover:text-white disabled:opacity-60 rounded-xl transition flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>{loading ? 'Refreshing...' : 'Refresh Insights'}</span>
        </button>
      </div>

      {/* Aggregate Metric Cards */}
      {insights && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 font-mono text-xs">
          <div className="glass-card p-5 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col justify-between">
            <div className="flex items-center gap-2 text-sky-400">
              <Users size={18} />
              <span className="font-bold text-slate-300">
                Total Active Contractors
              </span>
            </div>
            <span className="text-3xl font-bold text-sky-300 mt-3">
              {insights.count}
            </span>
          </div>

          <div className="glass-card p-5 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col justify-between">
            <div className="flex items-center gap-2 text-emerald-400">
              <TrendingUp size={18} />
              <span className="font-bold text-slate-300">
                Average Quality Score
              </span>
            </div>
            <span className="text-3xl font-bold text-emerald-400 mt-3">
              {insights.avgScore} / 100
            </span>
          </div>

          <div className="glass-card p-5 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col justify-between">
            <div className="flex items-center gap-2 text-indigo-400">
              <Award size={18} />
              <span className="font-bold text-slate-300">
                Elite Contractors (90+)
              </span>
            </div>
            <span className="text-3xl font-bold text-indigo-300 mt-3">
              {insights.eliteCount}
            </span>
          </div>

          <div className="glass-card p-5 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col justify-between">
            <div className="flex items-center gap-2 text-amber-400">
              <AlertTriangle size={18} />
              <span className="font-bold text-slate-300">
                Risky Contractors (&lt;60)
              </span>
            </div>
            <span className="text-3xl font-bold text-amber-300 mt-3">
              {insights.riskyCount}
            </span>
          </div>
        </div>
      )}

      {/* Score Distribution Visual Bar Grid */}
      {insights && (
        <div className="glass-card p-6 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col gap-4 font-mono text-xs">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <BarChart3 size={18} className="text-sky-400" />
            Contractor Score Distribution & Market Quality Tiering
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            {Object.entries(insights.scoreDistribution).map(
              ([range, count]) => (
                <div
                  key={range}
                  className="p-4 bg-slate-950/80 border border-white/5 rounded-xl flex flex-col justify-between gap-2"
                >
                  <span className="text-[10px] text-slate-400 uppercase font-bold">
                    Tier {range} Score
                  </span>
                  <div className="flex justify-between items-baseline">
                    <span className="text-2xl font-bold text-emerald-400">
                      {count}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      Contractors
                    </span>
                  </div>
                  <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden border border-white/5 mt-1">
                    <div
                      className="bg-emerald-400 h-full rounded-full"
                      style={{ width: `${Math.min(100, count * 33.3)}%` }}
                    />
                  </div>
                </div>
              ),
            )}
          </div>
        </div>
      )}

      {/* Leaderboard Table */}
      <div className="glass-card p-6 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col gap-4 font-mono text-xs overflow-x-auto">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <ShieldCheck size={18} className="text-emerald-400" />
          Contractor Performance Leaderboard (Ranked by Quality Score)
        </h3>

        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-700/60 text-slate-400 font-bold uppercase text-[10px]">
              <th className="py-3 px-2">Rank</th>
              <th className="py-3 px-2">Contractor ID</th>
              <th className="py-3 px-2">Quality Score</th>
              <th className="py-3 px-2">Job Speed</th>
              <th className="py-3 px-2">Paperwork</th>
              <th className="py-3 px-2">Grant Approval</th>
              <th className="py-3 px-2">Issues</th>
              <th className="py-3 px-2">Last Updated</th>
            </tr>
          </thead>
          <tbody>
            {records
              .slice()
              .sort((a, b) => b.score - a.score)
              .map((r, idx) => (
                <tr
                  key={r.contractor_id}
                  className="border-b border-slate-800/40 hover:bg-slate-800/30 transition text-slate-200"
                >
                  <td className="py-3 px-2 font-bold text-slate-400">
                    #{idx + 1}
                  </td>
                  <td className="py-3 px-2 font-bold text-sky-300">
                    {r.contractor_id}
                  </td>
                  <td className="py-3 px-2">
                    <span className="px-2.5 py-1 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
                      {r.score} / 100
                    </span>
                  </td>
                  <td className="py-3 px-2">{r.metrics?.jobSpeed || 90}%</td>
                  <td className="py-3 px-2">
                    {r.metrics?.paperworkAccuracy || 95}%
                  </td>
                  <td className="py-3 px-2 text-emerald-400 font-bold">
                    {r.metrics?.grantApprovalRate || 98}%
                  </td>
                  <td className="py-3 px-2">
                    {r.metrics?.issueFrequency === 0 ? (
                      <span className="text-emerald-400 font-bold">
                        0 Clean
                      </span>
                    ) : (
                      <span className="text-amber-400 font-bold">
                        {r.metrics?.issueFrequency || 0} Issue
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-2 text-slate-400 text-[11px]">
                    {new Date(r.updatedAt).toLocaleString('en-IE', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
