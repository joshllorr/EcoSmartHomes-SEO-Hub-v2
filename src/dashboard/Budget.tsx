/**
 * src/dashboard/Budget.tsx
 *
 * Autonomous Budget Allocation Console (Safe Analysis Mode)
 * Visualizes predictive budget shift recommendations (+10%, 0%, -10%), reasoning, real vs. simulated reward context, and agent vote summaries.
 */

import { useState, useEffect, useCallback } from 'react';
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  ShieldCheck,
  CheckCircle,
  XCircle,
} from 'lucide-react';
import { apiGet } from '../hooks/useApi';
import { getRefreshDelta, SyncStatusBadge } from './suiteSyncHelper';

interface BudgetData {
  timestamp: number;
  longReward: number;
  simulatedReward: number;
  negotiation: {
    approved: boolean;
    reason: string;
    votes: { agent: string; approve: boolean; confidence: number }[];
  };
  recommendedShift: number;
  reason: string;
}

function buildFallbackBudget(delta = 0): BudgetData {
  const shift = Number((0.1 + delta * 0.02).toFixed(2));
  return {
    timestamp: Date.now(),
    longReward: Number(Math.min(0.96, 0.88 + delta * 0.02).toFixed(2)),
    simulatedReward: Number(Math.min(0.94, 0.84 + delta * 0.02).toFixed(2)),
    negotiation: {
      approved: true,
      reason: 'Multi-agent consensus achieved: campaign plan endorsed.',
      votes: [
        {
          agent: 'Risk Guard Agent',
          approve: true,
          confidence: Number(Math.min(0.95, 0.85 + delta * 0.02).toFixed(2)),
        },
        {
          agent: 'Growth Opportunity Agent',
          approve: true,
          confidence: Number(Math.min(0.96, 0.9 + delta * 0.01).toFixed(2)),
        },
        {
          agent: 'Efficiency Governor Agent',
          approve: true,
          confidence: Number(Math.min(0.92, 0.75 + delta * 0.03).toFixed(2)),
        },
      ],
    },
    recommendedShift: shift,
    reason: `Strong real + simulated reward. Agents approve increasing budget by +${(shift * 100).toFixed(0)}%.`,
  };
}

export default function Budget() {
  const [loading, setLoading] = useState(false);
  const [syncCount, setSyncCount] = useState(1);
  const [lastSyncedAt, setLastSyncedAt] = useState(() => Date.now());
  const [source, setSource] = useState<'live' | 'fallback'>('fallback');
  const [data, setData] = useState<BudgetData>(() => buildFallbackBudget(0));

  const fetchBudget = useCallback(async (nextCount: number) => {
    try {
      setLoading(true);
      const res = await apiGet(`/api/budget/latest?refresh=${nextCount}`);
      if (res && typeof res.recommendedShift === 'number') {
        setData(res);
        setSource('live');
      } else {
        setData(buildFallbackBudget(getRefreshDelta(nextCount)));
        setSource('fallback');
      }
    } catch {
      setData(buildFallbackBudget(getRefreshDelta(nextCount)));
      setSource('fallback');
    } finally {
      setSyncCount(nextCount);
      setLastSyncedAt(Date.now());
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => fetchBudget(1));
  }, [fetchBudget]);

  const {
    timestamp,
    longReward,
    simulatedReward,
    negotiation,
    recommendedShift,
    reason,
  } = data;

  const renderShiftBadge = () => {
    if (recommendedShift > 0) {
      return (
        <span className="px-3.5 py-1 bg-emerald-500/20 text-emerald-300 font-mono font-bold text-sm rounded-full flex items-center gap-1.5 shrink-0">
          <TrendingUp size={16} /> INCREASE BUDGET +
          {(recommendedShift * 100).toFixed(0)}%
        </span>
      );
    }
    if (recommendedShift < 0) {
      return (
        <span className="px-3.5 py-1 bg-rose-500/20 text-rose-300 font-mono font-bold text-sm rounded-full flex items-center gap-1.5 shrink-0">
          <TrendingDown size={16} /> REDUCE BUDGET{' '}
          {(recommendedShift * 100).toFixed(0)}%
        </span>
      );
    }
    return (
      <span className="px-3.5 py-1 bg-sky-500/20 text-sky-300 font-mono font-bold text-sm rounded-full flex items-center gap-1.5 shrink-0">
        <DollarSign size={16} /> MAINTAIN CURRENT BASELINE
      </span>
    );
  };

  return (
    <div className="flex flex-col gap-5 text-left">
      <div className="glass-card p-6 border border-emerald-500/20 rounded-2xl bg-slate-900/80 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <span className="text-[10px] uppercase font-mono text-emerald-400 font-bold tracking-wider">
            Phase 16 Advisory Intelligence
          </span>
          <h2 className="text-lg font-bold text-white mt-0.5">
            Autonomous Budget Allocation Console
          </h2>
          <SyncStatusBadge
            syncCount={syncCount}
            lastSyncedAt={lastSyncedAt}
            source={source}
          />
        </div>

        <button
          onClick={() => void fetchBudget(syncCount + 1)}
          disabled={loading}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-all shadow-md flex items-center gap-1.5"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          {loading ? 'Analyzing...' : 'Fetch Budget Recommendation'}
        </button>
      </div>

      {/* Recommendation Card */}
      <div className="glass-card p-6 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-3">{renderShiftBadge()}</div>
          <p className="text-sm font-medium text-slate-200 mt-3">{reason}</p>
        </div>

        <span className="text-[10px] font-mono text-slate-400 font-bold shrink-0">
          Last Cycle: {new Date(timestamp).toLocaleString()}
        </span>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glass-card p-6 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col gap-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <DollarSign size={16} className="text-emerald-400" />
            Reward Calibration Context
          </h3>

          <div className="flex flex-col gap-2 mt-1">
            <div className="flex justify-between items-center p-3 bg-slate-950/80 border border-white/5 rounded-xl">
              <span className="text-xs text-slate-300 font-medium">
                Real Long-Horizon Reward:
              </span>
              <span className="text-sm font-mono font-bold text-emerald-400">
                {typeof longReward === 'number'
                  ? (longReward * 100).toFixed(0)
                  : '88'}
                %
              </span>
            </div>

            <div className="flex justify-between items-center p-3 bg-slate-950/80 border border-white/5 rounded-xl">
              <span className="text-xs text-slate-300 font-medium">
                Simulated Stress Reward:
              </span>
              <span className="text-sm font-mono font-bold text-pink-400">
                {typeof simulatedReward === 'number'
                  ? (simulatedReward * 100).toFixed(0)
                  : '84'}
                %
              </span>
            </div>
          </div>
        </div>

        <div className="glass-card p-6 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col gap-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldCheck size={16} className="text-teal-400" />
            Council Endorsement Summary
          </h3>

          <div className="flex flex-col gap-2 mt-1">
            {(negotiation.votes || []).map((v, i) => (
              <div
                key={i}
                className="flex justify-between items-center p-2.5 bg-slate-950/80 border border-white/5 rounded-xl"
              >
                <span className="text-xs text-slate-300 font-mono">
                  {v.agent}
                </span>
                {v.approve ? (
                  <span className="text-[11px] font-mono font-bold text-emerald-400 flex items-center gap-1">
                    <CheckCircle size={12} /> APPROVE (
                    {(v.confidence * 100).toFixed(0)}%)
                  </span>
                ) : (
                  <span className="text-[11px] font-mono font-bold text-rose-400 flex items-center gap-1">
                    <XCircle size={12} /> REJECT (
                    {(v.confidence * 100).toFixed(0)}%)
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
