/**
 * src/dashboard/SentimentIntelligenceDashboard.tsx
 *
 * Phase 38 SEO Hub Homeowner Sentiment Intelligence Console
 * Route: /dashboard/sentiment (p38_sentiment)
 */

import { useEffect, useState } from 'react';
import {
  Smile,
  Heart,
  ShieldCheck,
  RefreshCw,
  Zap,
  Euro,
  Leaf,
  Clock,
  Cpu,
  Award,
  AlertTriangle,
  Users,
  Compass,
} from 'lucide-react';
import { apiGet } from '../hooks/useApi';
import { getRefreshDelta, SyncStatusBadge } from './suiteSyncHelper';

const getFallbackSentimentMetrics = (syncCount = 1) => {
  const delta = getRefreshDelta(syncCount);
  return {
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
  };
};

export default function SentimentIntelligenceDashboard() {
  const [loading, setLoading] = useState(false);
  const [syncCount, setSyncCount] = useState(1);
  const [lastSyncedAt, setLastSyncedAt] = useState(() => Date.now());
  const [dataSource, setDataSource] = useState<'live' | 'fallback'>('fallback');
  const [metrics, setMetrics] = useState(() => getFallbackSentimentMetrics(1));

  const fetchInsights = async (nextSync = syncCount, isManual = false) => {
    try {
      setLoading(true);
      const res = await apiGet(`/api/sentiment/all?refresh=${nextSync}`);
      if (res && res.avgConfidence !== undefined) {
        setMetrics(res);
        setDataSource('live');
      } else {
        setMetrics(getFallbackSentimentMetrics(nextSync));
        setDataSource('fallback');
      }
    } catch (err) {
      console.warn('Sentiment intelligence fallback:', err);
      setMetrics(getFallbackSentimentMetrics(nextSync));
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
      {/* Header Banner */}
      <div className="glass-card p-6 border border-emerald-500/20 rounded-2xl bg-slate-900/80 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Smile size={18} className="text-emerald-400" />
            <span className="text-[10px] uppercase font-mono text-emerald-400 font-bold tracking-wider">
              Phase 38 National Psychological Model
            </span>
          </div>
          <h2 className="text-xl font-bold text-white mt-1">
            Homeowner Sentiment & Emotional Telemetry
          </h2>
          <p className="text-xs text-slate-400 font-mono mt-0.5">
            Macro sentiment intelligence correlated with SEAI timelines,
            contractor ratings, and AI copilot engagement.
          </p>
          <SyncStatusBadge
            syncCount={syncCount}
            lastSyncedAt={lastSyncedAt}
            source={dataSource}
          />
        </div>

        <button
          onClick={() => fetchInsights(syncCount + 1, true)}
          disabled={loading}
          className="px-4 py-2 bg-slate-950 border border-white/10 text-xs font-mono font-bold text-slate-300 hover:text-white disabled:opacity-60 rounded-xl transition flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>{loading ? 'Refreshing...' : 'Refresh Telemetry'}</span>
        </button>
      </div>

      {/* Aggregate Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4 font-mono text-xs">
        <div className="glass-card p-5 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col justify-between">
          <div className="flex items-center gap-2 text-emerald-400">
            <Zap size={18} />
            <span className="font-bold text-slate-300">Avg Confidence</span>
          </div>
          <span className="text-3xl font-bold text-emerald-400 mt-3">
            {metrics.avgConfidence}%
          </span>
        </div>

        <div className="glass-card p-5 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col justify-between">
          <div className="flex items-center gap-2 text-sky-400">
            <Compass size={18} />
            <span className="font-bold text-slate-300">
              Avg Process Clarity
            </span>
          </div>
          <span className="text-3xl font-bold text-sky-300 mt-3">
            {metrics.avgClarity}%
          </span>
        </div>

        <div className="glass-card p-5 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col justify-between">
          <div className="flex items-center gap-2 text-amber-400">
            <AlertTriangle size={18} />
            <span className="font-bold text-slate-300">Avg Stress Index</span>
          </div>
          <span className="text-3xl font-bold text-amber-300 mt-3">
            {metrics.avgStress}%
          </span>
        </div>

        <div className="glass-card p-5 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col justify-between">
          <div className="flex items-center gap-2 text-emerald-400">
            <Heart size={18} />
            <span className="font-bold text-slate-300">Avg Satisfaction</span>
          </div>
          <span className="text-3xl font-bold text-emerald-300 mt-3">
            {metrics.avgSatisfaction}%
          </span>
        </div>

        <div className="glass-card p-5 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col justify-between">
          <div className="flex items-center gap-2 text-indigo-400">
            <ShieldCheck size={18} />
            <span className="font-bold text-slate-300">Avg Platform Trust</span>
          </div>
          <span className="text-3xl font-bold text-indigo-300 mt-3">
            {metrics.avgTrust}%
          </span>
        </div>
      </div>

      {/* Psychological Correlations */}
      <div className="glass-card p-6 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col gap-4 font-mono text-xs">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <ShieldCheck size={18} className="text-emerald-400" />
          National Psychological Factor Correlations
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {metrics.correlations.map((c, idx) => (
            <div
              key={idx}
              className="p-4 bg-slate-950/80 border border-white/5 rounded-xl flex flex-col justify-between gap-2"
            >
              <span className="text-[10px] text-slate-400 uppercase font-bold">
                {c.factor}
              </span>
              <div className="flex justify-between items-baseline mt-1">
                <span className="text-base font-bold text-emerald-400">
                  {c.impact}
                </span>
                <span className="text-[10px] text-sky-300">{c.status}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
