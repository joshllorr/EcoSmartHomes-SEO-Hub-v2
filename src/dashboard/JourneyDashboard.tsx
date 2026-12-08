/**
 * src/dashboard/JourneyDashboard.tsx
 *
 * Phase 32 SEO Hub Master Homeowner Journey Operational Intelligence Console
 * Route / View: /dashboard/journey (p32_journey)
 */

import { useState, useEffect } from 'react';
import {
  Compass,
  Clock,
  TrendingUp,
  RefreshCw,
  CheckCircle2,
  ShieldCheck,
  User,
  Wrench,
  AlertTriangle,
} from 'lucide-react';
import { apiGet } from '../hooks/useApi';
import { getRefreshDelta, SyncStatusBadge } from './suiteSyncHelper';
import {
  JOURNEY_EVENT_METADATA,
  JourneyEventType,
} from '../../logic/journey/journeyEngine';

const getFallbackJourneyMetrics = (syncCount = 1) => {
  const delta = getRefreshDelta(syncCount);
  return {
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
      { stage: 'Advisor Booked', count: 116 + delta, avgDuration: '1.1 days' },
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
      { stage: 'SEAI Submitted', count: 94 + delta, avgDuration: '1.2 days' },
      { stage: 'SEAI Approved', count: 90 + delta, avgDuration: '4.2 days' },
      { stage: 'Grant Disbursed', count: 88 + delta, avgDuration: '7.1 days' },
    ],
    regionalSpeed: [
      { county: 'Limerick', avgDays: '16.8 days', count: 34 + delta },
      { county: 'Cork', avgDays: '18.2 days', count: 28 },
      { county: 'Clare', avgDays: '19.5 days', count: 18 },
      { county: 'Kerry', avgDays: '21.1 days', count: 14 },
    ],
  };
};

export default function JourneyDashboard() {
  const [loading, setLoading] = useState(false);
  const [journeyData, setJourneyData] = useState<any>(null);
  const [syncCount, setSyncCount] = useState(1);
  const [lastSyncedAt, setLastSyncedAt] = useState(() => Date.now());
  const [dataSource, setDataSource] = useState<'live' | 'fallback'>('fallback');
  const [metrics, setMetrics] = useState(() => getFallbackJourneyMetrics(1));

  const fetchData = async (nextSync = syncCount, isManual = false) => {
    try {
      setLoading(true);
      const res = await apiGet(`/api/journey/insights?refresh=${nextSync}`);
      if (res && res.metrics) {
        setMetrics(res.metrics);
        setDataSource('live');
      } else {
        setMetrics(getFallbackJourneyMetrics(nextSync));
        setDataSource('fallback');
      }
      const jRes = await apiGet(`/api/journey?refresh=${nextSync}`);
      if (jRes && jRes.record) {
        setJourneyData(jRes.record);
      }
    } catch (err) {
      console.warn('Journey dashboard fallback:', err);
      setMetrics(getFallbackJourneyMetrics(nextSync));
      setDataSource('fallback');
    } finally {
      if (isManual) setSyncCount(nextSync);
      setLastSyncedAt(Date.now());
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(1, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex flex-col gap-5 text-left font-sans">
      {/* Top Banner */}
      <div className="glass-card p-6 border border-emerald-500/20 rounded-2xl bg-slate-900/80 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <span className="text-[10px] uppercase font-mono text-emerald-400 font-bold tracking-wider">
            Phase 32 Unified Homeowner Journey Intelligence
          </span>
          <h2 className="text-xl font-bold text-white mt-0.5">
            End-to-End Homeowner Retrofit & SEAI Lifecycle Analytics
          </h2>
          <SyncStatusBadge
            syncCount={syncCount}
            lastSyncedAt={lastSyncedAt}
            source={dataSource}
          />
        </div>

        <button
          onClick={() => fetchData(syncCount + 1, true)}
          disabled={loading}
          className="px-4 py-2 bg-slate-950/80 border border-white/10 text-xs font-mono font-bold text-slate-300 hover:text-white disabled:opacity-60 rounded-xl transition flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>{loading ? 'Refreshing...' : 'Refresh Analytics'}</span>
        </button>
      </div>

      {/* Metric Cards Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 font-mono text-xs">
        <div className="glass-card p-5 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col justify-between">
          <div className="flex items-center gap-2 text-sky-400">
            <Compass size={18} />
            <span className="font-bold text-slate-300">
              Total Active Journeys
            </span>
          </div>
          <span className="text-3xl font-bold text-sky-300 mt-3">
            {metrics.totalJourneys}
          </span>
        </div>

        <div className="glass-card p-5 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col justify-between">
          <div className="flex items-center gap-2 text-emerald-400">
            <Clock size={18} />
            <span className="font-bold text-slate-300">
              Avg Time-to-Completion
            </span>
          </div>
          <span className="text-3xl font-bold text-emerald-400 mt-3">
            {metrics.avgTimeToCompletion}
          </span>
        </div>

        <div className="glass-card p-5 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col justify-between">
          <div className="flex items-center gap-2 text-indigo-400">
            <TrendingUp size={18} />
            <span className="font-bold text-slate-300">
              Journey Success Rate
            </span>
          </div>
          <span className="text-3xl font-bold text-indigo-300 mt-3">
            {metrics.completionRate}
          </span>
        </div>

        <div className="glass-card p-5 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col justify-between">
          <div className="flex items-center gap-2 text-amber-400">
            <AlertTriangle size={18} />
            <span className="font-bold text-slate-300">Primary Bottleneck</span>
          </div>
          <span className="text-xs font-bold text-amber-300 mt-3 leading-snug">
            {metrics.bottleneckPhase}
          </span>
        </div>
      </div>

      {/* 11-Stage Funnel Table */}
      <div className="glass-card p-6 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col gap-4 font-mono text-xs">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <ShieldCheck size={18} className="text-emerald-400" />
          Master 13-Milestone Journey Conversion & Stage Duration Funnel
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {metrics.funnelStages.map((stg, idx) => (
            <div
              key={idx}
              className="p-4 bg-slate-950/80 border border-white/5 rounded-xl flex flex-col justify-between"
            >
              <span className="text-[10px] text-slate-400 uppercase font-bold">
                {stg.stage}
              </span>
              <div className="flex justify-between items-baseline mt-2">
                <span className="text-2xl font-bold text-emerald-400">
                  {stg.count}
                </span>
                <span className="text-[10px] text-sky-300">
                  Duration: {stg.avgDuration}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Regional Speed Comparison */}
      <div className="glass-card p-6 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col gap-4 font-mono text-xs">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Clock size={18} className="text-sky-400" />
          Regional Journey Time-to-Completion Breakdown
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {metrics.regionalSpeed.map((reg, idx) => (
            <div
              key={idx}
              className="p-4 bg-slate-950/80 border border-white/5 rounded-xl flex justify-between items-center"
            >
              <div>
                <span className="font-bold text-white text-sm">
                  County {reg.county}
                </span>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {reg.count} Active Retrofit Journeys
                </p>
              </div>
              <span className="text-sky-300 font-bold text-base">
                {reg.avgDays}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
