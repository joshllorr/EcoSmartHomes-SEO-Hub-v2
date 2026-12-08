/**
 * src/dashboard/GrantPdfAnalytics.tsx
 *
 * Phase 24 SEO Hub Internal Grant PDF Analytics Panel
 * Route / Sub-view:
 * - /dashboard/grants/pdf (p24_pdf)
 *
 * Tracks:
 * - PDF generation count
 * - PDF download rate (%)
 * - Advisor booking correlation (%)
 * - Regional PDF distribution (Limerick, Cork, Dublin, Galway)
 */

import { useState, useEffect, useCallback } from 'react';
import {
  FileText,
  Download,
  TrendingUp,
  Users,
  RefreshCw,
  MapPin,
} from 'lucide-react';
import { apiGet } from '../hooks/useApi';
import { getRefreshDelta, SyncStatusBadge } from './suiteSyncHelper';

interface PdfMetricsData {
  totalGenerated: number;
  totalDownloaded: number;
  downloadRate: string;
  advisorBookingCorrelation: string;
  regionalPdfDistribution: { region: string; count: number; percent: string }[];
}

function buildFallbackPdfMetrics(delta = 0): PdfMetricsData {
  const totalGenerated = 142 + delta;
  const totalDownloaded = 87 + delta;
  const limerickCount = 42 + Math.ceil(delta * 0.5);
  const corkCount = 28 + Math.floor(delta * 0.3);
  const dublinCount = 12 + Math.floor(delta * 0.2);
  const galwayCount = Math.max(
    1,
    totalDownloaded - limerickCount - corkCount - dublinCount,
  );
  const pct = (n: number) =>
    `${Math.round((n / Math.max(1, totalDownloaded)) * 100)}%`;

  return {
    totalGenerated,
    totalDownloaded,
    downloadRate:
      delta === 0
        ? '61.2%'
        : `${((totalDownloaded / Math.max(1, totalGenerated)) * 100).toFixed(1)}%`,
    advisorBookingCorrelation: `${(78.4 + delta * 0.2).toFixed(1)}%`,
    regionalPdfDistribution:
      delta === 0
        ? [
            { region: 'Limerick', count: 42, percent: '48%' },
            { region: 'Cork', count: 28, percent: '32%' },
            { region: 'Dublin', count: 12, percent: '14%' },
            { region: 'Galway', count: 5, percent: '6%' },
          ]
        : [
            {
              region: 'Limerick',
              count: limerickCount,
              percent: pct(limerickCount),
            },
            { region: 'Cork', count: corkCount, percent: pct(corkCount) },
            {
              region: 'Dublin',
              count: dublinCount,
              percent: pct(dublinCount),
            },
            {
              region: 'Galway',
              count: galwayCount,
              percent: pct(galwayCount),
            },
          ],
  };
}

export default function GrantPdfAnalytics() {
  const [loading, setLoading] = useState(false);
  const [syncCount, setSyncCount] = useState(1);
  const [lastSyncedAt, setLastSyncedAt] = useState(() => Date.now());
  const [source, setSource] = useState<'live' | 'fallback'>('fallback');
  const [metrics, setMetrics] = useState<PdfMetricsData>(() =>
    buildFallbackPdfMetrics(0),
  );

  const fetchPdfAnalytics = useCallback(async (nextCount: number) => {
    try {
      setLoading(true);
      const res = await apiGet(`/api/grants/pdf-insights?refresh=${nextCount}`);
      if (res && res.pdfMetrics) {
        setMetrics(res.pdfMetrics);
        setSource('live');
      } else {
        setMetrics(buildFallbackPdfMetrics(getRefreshDelta(nextCount)));
        setSource('fallback');
      }
    } catch {
      setMetrics(buildFallbackPdfMetrics(getRefreshDelta(nextCount)));
      setSource('fallback');
    } finally {
      setSyncCount(nextCount);
      setLastSyncedAt(Date.now());
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => fetchPdfAnalytics(1));
  }, [fetchPdfAnalytics]);

  return (
    <div className="flex flex-col gap-5 text-left font-sans">
      {/* Header Banner */}
      <div className="glass-card p-6 border border-sky-500/20 rounded-2xl bg-slate-900/80 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <span className="text-[10px] uppercase font-mono text-sky-400 font-bold tracking-wider">
            Phase 24 SEAI PDF Generation Engine
          </span>
          <h2 className="text-xl font-bold text-white mt-0.5">
            SEAI Grant Report PDF Analytics & Download Performance
          </h2>
          <SyncStatusBadge
            syncCount={syncCount}
            lastSyncedAt={lastSyncedAt}
            source={source}
          />
        </div>

        <button
          onClick={() => void fetchPdfAnalytics(syncCount + 1)}
          disabled={loading}
          className="px-4 py-2 bg-slate-950/80 border border-white/10 text-xs font-mono font-bold text-slate-300 hover:text-white rounded-xl transition flex items-center gap-2"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>Refresh PDF Data</span>
        </button>
      </div>

      {/* Metrics Summary Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="glass-card p-5 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col justify-between">
          <div className="flex items-center gap-2">
            <FileText size={18} className="text-sky-400" />
            <span className="text-xs font-mono font-bold text-slate-300">
              PDFs Generated
            </span>
          </div>
          <span className="text-3xl font-bold font-mono text-sky-300 mt-3">
            {metrics.totalGenerated}
          </span>
        </div>

        <div className="glass-card p-5 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col justify-between">
          <div className="flex items-center gap-2">
            <Download size={18} className="text-emerald-400" />
            <span className="text-xs font-mono font-bold text-slate-300">
              PDF Downloads
            </span>
          </div>
          <span className="text-3xl font-bold font-mono text-emerald-400 mt-3">
            {metrics.totalDownloaded}
          </span>
        </div>

        <div className="glass-card p-5 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp size={18} className="text-indigo-400" />
            <span className="text-xs font-mono font-bold text-slate-300">
              Download Rate
            </span>
          </div>
          <span className="text-3xl font-bold font-mono text-indigo-300 mt-3">
            {metrics.downloadRate}
          </span>
        </div>

        <div className="glass-card p-5 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col justify-between">
          <div className="flex items-center gap-2">
            <Users size={18} className="text-purple-400" />
            <span className="text-xs font-mono font-bold text-slate-300">
              Advisor Correlation
            </span>
          </div>
          <span className="text-3xl font-bold font-mono text-purple-300 mt-3">
            {metrics.advisorBookingCorrelation}
          </span>
        </div>
      </div>

      {/* Regional PDF Distribution */}
      <div className="glass-card p-6 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col gap-4">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <MapPin size={18} className="text-sky-400" />
          Regional PDF Report Distribution
        </h3>

        <div className="flex flex-col gap-3 font-mono text-xs">
          {metrics.regionalPdfDistribution.map((item, idx) => (
            <div
              key={idx}
              className="p-4 bg-slate-950/80 border border-white/5 rounded-xl flex justify-between items-center"
            >
              <div>
                <span className="font-bold text-white">
                  {item.region} Region
                </span>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {item.count} PDF reports exported
                </p>
              </div>
              <span className="text-sky-400 font-bold text-sm">
                {item.percent}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
