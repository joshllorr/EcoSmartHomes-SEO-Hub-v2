/**
 * src/dashboard/Content.tsx
 *
 * Autonomous Content Generation Console
 * Renders SERP, CRO, and simulation aligned content drafts, intelligence signals used, and top action biases.
 */

import { useState, useEffect, useCallback } from 'react';
import { FileText, RefreshCw, Sparkles, CheckCircle2, Eye } from 'lucide-react';
import { apiGet } from '../hooks/useApi';
import { getRefreshDelta, SyncStatusBadge } from './suiteSyncHelper';

interface ContentData {
  timestamp: number;
  contentDraft: string;
  fusion: { contentQuality?: number; competitorContentQuality?: number };
  heatmap: { scrollDepth?: number; clickConcentration?: number };
  simState: { cpcVolatility?: number; regionalDemandShock?: number };
  negotiation: { approved?: boolean };
  biases: Record<string, number>;
}

const DRAFT_ANGLES = [
  'Limerick & Munster Heat Pump + Solar PV Grants',
  'Cork & Limerick Deep Retrofit SEAI One-Stop-Shop Guide',
  'Smart Battery Storage + Evening Tariff Optimization',
  'Pre-1995 Cavity & External Wall Insulation BER A2 Roadmap',
];

function buildFallbackContent(delta = 0, syncCount = 1): ContentData {
  const angle = DRAFT_ANGLES[delta % DRAFT_ANGLES.length];
  return {
    timestamp: Date.now(),
    contentDraft: `## Cut Your Energy Bills With Smarter Home Upgrades\n*Focus Angle: ${angle} (Pass #${syncCount})*\n\n### Clear, Fast Benefits\nHomeowners in Limerick choose EcoSmartHomes for **quick savings**, **comfort upgrades**, and **trusted local expertise**.\n\n### What Competitors Don't Tell You\n- Hidden costs in retrofit planning\n- Poor insulation choices that reduce savings\n- Missed SEAI grants due to incorrect paperwork\n\n### Ready to Improve Your Home?\nBook a free comfort assessment today.`,
    fusion: {
      contentQuality: Number(Math.min(0.92, 0.65 + delta * 0.04).toFixed(2)),
      competitorContentQuality: 0.82,
    },
    heatmap: {
      scrollDepth: Number(Math.min(0.68, 0.42 + delta * 0.03).toFixed(2)),
      clickConcentration: Number(
        Math.min(0.55, 0.28 + delta * 0.02).toFixed(2),
      ),
    },
    simState: {
      cpcVolatility: Number(Math.max(0.14, 0.28 - delta * 0.02).toFixed(2)),
      regionalDemandShock: Number((0.15 + delta * 0.02).toFixed(2)),
    },
    negotiation: { approved: true },
    biases: {
      'adjust-keywords': Number(Math.min(0.96, 0.88 + delta * 0.02).toFixed(2)),
      'adjust-regions': Number(Math.min(0.94, 0.84 + delta * 0.02).toFixed(2)),
      'adjust-bidding': 0.76,
      'adjust-budget': 0.65,
    },
  };
}

export default function Content() {
  const [loading, setLoading] = useState(false);
  const [syncCount, setSyncCount] = useState(1);
  const [lastSyncedAt, setLastSyncedAt] = useState(() => Date.now());
  const [source, setSource] = useState<'live' | 'fallback'>('fallback');
  const [data, setData] = useState<ContentData>(() =>
    buildFallbackContent(0, 1),
  );

  const fetchContent = useCallback(async (nextCount: number) => {
    try {
      setLoading(true);
      const res = await apiGet(`/api/content/latest?refresh=${nextCount}`);
      if (res && res.contentDraft) {
        setData(res);
        setSource('live');
      } else {
        setData(buildFallbackContent(getRefreshDelta(nextCount), nextCount));
        setSource('fallback');
      }
    } catch {
      setData(buildFallbackContent(getRefreshDelta(nextCount), nextCount));
      setSource('fallback');
    } finally {
      setSyncCount(nextCount);
      setLastSyncedAt(Date.now());
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => fetchContent(1));
  }, [fetchContent]);

  const {
    timestamp,
    contentDraft,
    fusion,
    heatmap,
    simState,
    negotiation,
    biases,
  } = data;

  const topBiases = Object.entries(biases || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  return (
    <div className="flex flex-col gap-5 text-left">
      {/* Header Banner */}
      <div className="glass-card p-6 border border-emerald-500/20 rounded-2xl bg-slate-900/80 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <span className="text-[10px] uppercase font-mono text-emerald-400 font-bold tracking-wider">
            Phase 21 Content Generation Engine
          </span>
          <h2 className="text-lg font-bold text-white mt-0.5">
            Autonomous Content Generation Console
          </h2>
          <SyncStatusBadge
            syncCount={syncCount}
            lastSyncedAt={lastSyncedAt}
            source={source}
          />
        </div>

        <button
          onClick={() => void fetchContent(syncCount + 1)}
          disabled={loading}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-all shadow-md flex items-center gap-1.5"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          {loading ? 'Generating Draft...' : 'Generate Fresh Content Draft'}
        </button>
      </div>

      {/* Grid: Left Column Draft Preview, Right Column Signals */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Content Draft Markdown Card */}
        <div className="lg:col-span-2 glass-card p-6 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col gap-4">
          <div className="flex justify-between items-center pb-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <FileText size={18} className="text-emerald-400" />
              <h3 className="text-sm font-bold text-white">
                Generated Content Draft
              </h3>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Generated: {new Date(timestamp).toLocaleTimeString()}
            </span>
          </div>

          <div className="p-4 bg-slate-950/80 border border-white/5 rounded-xl text-slate-200 text-xs font-mono whitespace-pre-wrap leading-relaxed">
            {contentDraft}
          </div>
        </div>

        {/* Intelligence Signals & Top Biases */}
        <div className="flex flex-col gap-4">
          {/* Signals Used */}
          <div className="glass-card p-5 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Eye size={16} className="text-teal-400" />
              <h3 className="text-xs font-bold text-white font-mono uppercase">
                Autonomous Signals Used
              </h3>
            </div>
            <div className="flex flex-col gap-2 text-xs font-mono text-slate-300">
              <div className="flex justify-between">
                <span className="text-slate-400">Scroll Depth:</span>
                <span className="text-teal-300 font-bold">
                  {((heatmap?.scrollDepth ?? 0.42) * 100).toFixed(0)}%
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">
                  Competitor Content Quality:
                </span>
                <span className="text-teal-300 font-bold">
                  {fusion?.competitorContentQuality ?? 0.82}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">CPC Volatility:</span>
                <span className="text-pink-300 font-bold">
                  ±{((simState?.cpcVolatility ?? 0.28) * 100).toFixed(0)}%
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Negotiation Council:</span>
                <span
                  className={`font-bold ${negotiation?.approved ? 'text-emerald-400' : 'text-rose-400'}`}
                >
                  {negotiation?.approved ? 'Approved' : 'Vetoed'}
                </span>
              </div>
            </div>
          </div>

          {/* Top Biases */}
          <div className="glass-card p-5 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-amber-400" />
              <h3 className="text-xs font-bold text-white font-mono uppercase">
                Top Evolved Biases
              </h3>
            </div>
            <div className="flex flex-col gap-2">
              {topBiases.map(([type, score], i) => (
                <div
                  key={i}
                  className="flex justify-between items-center text-xs font-mono"
                >
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 size={12} className="text-amber-400" />
                    <span className="text-slate-200 font-bold uppercase">
                      {type}
                    </span>
                  </div>
                  <span className="text-amber-300 font-bold">
                    {score.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
