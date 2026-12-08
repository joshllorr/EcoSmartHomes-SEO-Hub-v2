/**
 * src/dashboard/HomeownerAnalytics.tsx
 *
 * Phase 26 SEO Hub Internal Homeowner Portal Analytics Panel
 * Routes / Sub-views:
 * - /dashboard/homeowners (p26_homeowners) -> Homeowner Registrations & Progress Overview
 * - /dashboard/homeowners/logs (p26_homeowners_logs) -> User Registration Audit Logs
 * - /dashboard/homeowners/insights (p26_homeowners_insights) -> Paperwork Completion & Conversion Insights
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Users,
  FileCheck,
  TrendingUp,
  Award,
  Layers,
  RefreshCw,
} from 'lucide-react';
import { apiGet } from '../hooks/useApi';
import { getRefreshDelta, SyncStatusBadge } from './suiteSyncHelper';

interface HomeownerMetricsData {
  totalRegisteredHomeowners: number;
  paperworkCompletionRate: string;
  appointmentConversionRate: string;
  upgradeTimelineProgress: string;
  grantSubmissionSuccessRate: string;
  timelineMilestones: {
    step: string;
    completed: number;
    inProgress: number;
    pending: number;
  }[];
}

function buildFallbackHomeownerMetrics(delta = 0): HomeownerMetricsData {
  return {
    totalRegisteredHomeowners: 124 + delta * 2,
    paperworkCompletionRate: `${(74.2 + delta * 0.5).toFixed(1)}%`,
    appointmentConversionRate: `${(68.5 + delta * 0.4).toFixed(1)}%`,
    upgradeTimelineProgress: `${(48.0 + delta * 0.8).toFixed(1)}%`,
    grantSubmissionSuccessRate: `${Math.min(99.0, 92.4 + delta * 0.3).toFixed(1)}%`,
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
  };
}

export default function HomeownerAnalytics() {
  const [loading, setLoading] = useState(false);
  const [syncCount, setSyncCount] = useState(1);
  const [lastSyncedAt, setLastSyncedAt] = useState(() => Date.now());
  const [source, setSource] = useState<'live' | 'fallback'>('fallback');
  const [metrics, setMetrics] = useState<HomeownerMetricsData>(() =>
    buildFallbackHomeownerMetrics(0),
  );

  const fetchInsights = useCallback(async (nextCount: number) => {
    const delta = getRefreshDelta(nextCount);
    try {
      setLoading(true);
      const res = await apiGet(`/api/homeowners/insights?refresh=${nextCount}`);
      if (res && res.metrics) {
        setMetrics((prev) => ({
          totalRegisteredHomeowners: res.metrics.totalRegisteredHomeowners,
          paperworkCompletionRate: res.metrics.paperworkCompletionRate,
          appointmentConversionRate: res.metrics.appointmentConversionRate,
          upgradeTimelineProgress: res.metrics.upgradeTimelineProgress,
          grantSubmissionSuccessRate: res.metrics.grantSubmissionSuccessRate,
          timelineMilestones: res.timelineMilestones || prev.timelineMilestones,
        }));
        setSource('live');
      } else {
        setMetrics(buildFallbackHomeownerMetrics(delta));
        setSource('fallback');
      }
    } catch {
      setMetrics(buildFallbackHomeownerMetrics(delta));
      setSource('fallback');
    } finally {
      setSyncCount(nextCount);
      setLastSyncedAt(Date.now());
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => fetchInsights(1));
  }, [fetchInsights]);

  return (
    <div className="flex flex-col gap-5 text-left font-sans">
      {/* Header Banner */}
      <div className="glass-card p-6 border border-emerald-500/20 rounded-2xl bg-slate-900/80 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <span className="text-[10px] uppercase font-mono text-emerald-400 font-bold tracking-wider">
            Phase 26 Homeowner Portal Analytics
          </span>
          <h2 className="text-xl font-bold text-white mt-0.5">
            Homeowner Accounts & Upgrade Progress Insights
          </h2>
          <SyncStatusBadge
            syncCount={syncCount}
            lastSyncedAt={lastSyncedAt}
            source={source}
          />
        </div>

        <button
          onClick={() => void fetchInsights(syncCount + 1)}
          disabled={loading}
          className="px-4 py-2 bg-slate-950/80 border border-white/10 text-xs font-mono font-bold text-slate-300 hover:text-white rounded-xl transition flex items-center gap-2"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>Refresh Insights</span>
        </button>
      </div>

      {/* Metrics Summary Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 font-mono text-xs">
        <div className="glass-card p-5 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col justify-between">
          <div className="flex items-center gap-2 text-sky-400">
            <Users size={18} />
            <span className="font-bold text-slate-300">
              Registered Homeowners
            </span>
          </div>
          <span className="text-3xl font-bold text-sky-300 mt-3">
            {metrics.totalRegisteredHomeowners}
          </span>
        </div>

        <div className="glass-card p-5 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col justify-between">
          <div className="flex items-center gap-2 text-emerald-400">
            <FileCheck size={18} />
            <span className="font-bold text-slate-300">
              Paperwork Completion
            </span>
          </div>
          <span className="text-3xl font-bold text-emerald-400 mt-3">
            {metrics.paperworkCompletionRate}
          </span>
        </div>

        <div className="glass-card p-5 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col justify-between">
          <div className="flex items-center gap-2 text-indigo-400">
            <TrendingUp size={18} />
            <span className="font-bold text-slate-300">Advisor Conversion</span>
          </div>
          <span className="text-3xl font-bold text-indigo-300 mt-3">
            {metrics.appointmentConversionRate}
          </span>
        </div>

        <div className="glass-card p-5 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col justify-between">
          <div className="flex items-center gap-2 text-purple-400">
            <Award size={18} />
            <span className="font-bold text-slate-300">
              SEAI Grant Approval
            </span>
          </div>
          <span className="text-3xl font-bold text-purple-300 mt-3">
            {metrics.grantSubmissionSuccessRate}
          </span>
        </div>
      </div>

      {/* Upgrade Timeline Milestones */}
      <div className="glass-card p-6 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col gap-4 font-mono text-xs">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Layers size={18} className="text-emerald-400" />
          Homeowner Retrofit Timeline Progress Milestones
        </h3>

        <div className="flex flex-col gap-3">
          {metrics.timelineMilestones.map((m, idx) => (
            <div
              key={idx}
              className="p-4 bg-slate-950/80 border border-white/5 rounded-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-3"
            >
              <div>
                <span className="font-bold text-white text-sm">{m.step}</span>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Progress Across Registered Homeowners
                </p>
              </div>

              <div className="flex items-center gap-4 text-xs font-bold">
                <span className="text-emerald-400">
                  {m.completed} Completed
                </span>
                <span className="text-sky-300">{m.inProgress} In Progress</span>
                <span className="text-slate-400">{m.pending} Pending</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
