/**
 * src/dashboard/Fusion.tsx
 *
 * Autonomous SEO + Ads Fusion Engine Console
 * Visualizes multi-channel fusion decisions, signal strength meters, reasoning breakdown, and actuator mapping.
 */

import { useState, useEffect } from 'react';
import {
  Zap,
  Layers,
  Activity,
  TrendingUp,
  RefreshCw,
  ShieldCheck,
  MapPin,
  Tag,
  Sliders,
} from 'lucide-react';
import { apiGet } from '../hooks/useApi';
import { getRefreshDelta, SyncStatusBadge } from './suiteSyncHelper';

interface FusionLogItem {
  fusion: {
    reason: string;
    signalStrength: number;
    suggestedActionType: string;
  };
  ctx?: any;
  timestamp: number;
}

const getFallbackFusionLogs = (syncCount: number): FusionLogItem[] => {
  const now = Date.now();
  const delta = getRefreshDelta(syncCount);
  const logs: FusionLogItem[] = [
    {
      fusion: {
        reason: 'High reward + strong regional demand -> expand regions.',
        signalStrength: Number(Math.min(0.98, 0.9 + delta * 0.02).toFixed(2)),
        suggestedActionType: 'adjust-regions',
      },
      timestamp: now - 3600000,
    },
    {
      fusion: {
        reason: 'Good reward + backlink growth -> expand keywords.',
        signalStrength: 0.8,
        suggestedActionType: 'adjust-keywords',
      },
      timestamp: now - 7200000,
    },
    {
      fusion: {
        reason: 'Competitors pushing hard -> adjust bidding strategy.',
        signalStrength: 0.7,
        suggestedActionType: 'adjust-bidding',
      },
      timestamp: now - 14400000,
    },
  ];
  if (syncCount > 1) {
    logs.unshift({
      fusion: {
        reason: `Sync #${syncCount}: Strong SEAI heat pump SERP momentum + paid CTR uplift.`,
        signalStrength: 0.94,
        suggestedActionType: 'amplify-limerick-v94',
      },
      timestamp: now,
    });
  }
  return logs;
};

export default function Fusion() {
  const [loading, setLoading] = useState(false);
  const [syncCount, setSyncCount] = useState(1);
  const [lastSyncedAt, setLastSyncedAt] = useState(() => Date.now());
  const [dataSource, setDataSource] = useState<'live' | 'fallback'>('fallback');
  const [fusionLogs, setFusionLogs] = useState<FusionLogItem[]>(() =>
    getFallbackFusionLogs(1),
  );

  const fetchFusionHistory = async (nextSync = syncCount, isManual = false) => {
    try {
      setLoading(true);
      const res = await apiGet(`/api/fusion/history?refresh=${nextSync}`);
      if (res?.ok && res.history) {
        const list = Object.values(res.history) as FusionLogItem[];
        if (list.length) {
          setFusionLogs(list.sort((a, b) => b.timestamp - a.timestamp));
        }
        setDataSource('live');
      } else {
        setFusionLogs(getFallbackFusionLogs(nextSync));
        setDataSource('fallback');
      }
    } catch (err) {
      console.warn('Fusion history fallback:', err);
      setFusionLogs(getFallbackFusionLogs(nextSync));
      setDataSource('fallback');
    } finally {
      if (isManual) setSyncCount(nextSync);
      setLastSyncedAt(Date.now());
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFusionHistory(1, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex flex-col gap-5 text-left">
      <div className="glass-card p-6 border border-sky-500/20 rounded-2xl bg-slate-900/80 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <span className="text-[10px] uppercase font-mono text-sky-400 font-bold tracking-wider">
            Phase 11 Cross-Channel Engine
          </span>
          <h2 className="text-lg font-bold text-white mt-0.5">
            Autonomous SEO + Ads Fusion Console
          </h2>
          <SyncStatusBadge
            syncCount={syncCount}
            lastSyncedAt={lastSyncedAt}
            source={dataSource}
          />
        </div>

        <button
          onClick={() => fetchFusionHistory(syncCount + 1, true)}
          disabled={loading}
          className="px-4 py-2 bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white text-xs font-bold rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          {loading ? 'Refreshing...' : 'Fetch Fusion Log'}
        </button>
      </div>

      {/* Fusion Logs Stream */}
      <div className="glass-card p-6 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <Layers size={18} className="text-sky-400" />
          <h3 className="text-sm font-bold text-white">
            Multi-Channel Fused Intelligence Decisions
          </h3>
        </div>

        <div className="divide-y divide-white/5">
          {fusionLogs.map((item, idx) => (
            <div
              key={idx}
              className="py-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4"
            >
              <div className="flex items-start gap-3 flex-1">
                <div className="p-2.5 bg-slate-950 border border-sky-500/30 rounded-xl text-sky-300 mt-0.5">
                  <Activity size={18} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold font-mono text-white uppercase">
                      {item.fusion.suggestedActionType}
                    </span>
                    <span className="px-2.5 py-0.5 bg-sky-500/20 text-sky-300 font-mono font-bold text-[10px] rounded-full">
                      Signal: {(item.fusion.signalStrength * 100).toFixed(0)}%
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1 font-medium">
                    {item.fusion.reason}
                  </p>
                </div>
              </div>

              <span className="text-[10px] font-mono text-slate-400 font-bold shrink-0">
                {new Date(item.timestamp).toLocaleTimeString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
