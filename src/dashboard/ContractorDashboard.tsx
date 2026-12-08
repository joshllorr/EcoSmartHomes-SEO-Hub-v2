/**
 * src/dashboard/ContractorDashboard.tsx
 *
 * Phase 28 SEO Hub Internal Contractor & Job Coordination Dashboard
 * Views:
 * - /dashboard/contractors (p28_contractors) -> SEAI Registered Contractor Pool
 * - /dashboard/jobs (p28_jobs) -> Retrofit Installation Job Queue
 * - /dashboard/jobs/calendar (p28_jobs_calendar) -> Trade Schedule & Compliance Workflow
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Wrench,
  Calendar,
  Users,
  RefreshCw,
  MapPin,
  Phone,
} from 'lucide-react';
import { apiGet, apiPost } from '../hooks/useApi';
import {
  getRefreshDelta,
  loadPersistedState,
  savePersistedState,
  SyncStatusBadge,
} from './suiteSyncHelper';

interface ContractorDashboardProps {
  view?: 'contractors' | 'jobs' | 'calendar';
}

interface ContractorRecord {
  id: string;
  name: string;
  rating: number;
  jobsCompleted: number;
  type: string[];
  region: string[];
  contact: { phone: string; email?: string };
}

interface RetrofitJobRecord {
  job_id: string;
  task: string;
  status: 'scheduled' | 'in_progress' | 'completed';
  scheduledDate: string;
  scheduledTime: string;
  contractorName: string;
  homeowner_id: string;
}

function buildFallbackContractors(delta = 0): ContractorRecord[] {
  return [
    {
      id: 'ctr_greenheat',
      name: 'GreenHeat Solutions',
      rating: 4.9,
      jobsCompleted: 148 + delta,
      type: ['Air-to-Water Heat Pump', 'F-Gas Certified'],
      region: ['Limerick', 'Clare', 'Tipperary'],
      contact: {
        phone: '061-442-810',
        email: 'dispatch@greenheatsolutions.ie',
      },
    },
    {
      id: 'ctr_ecosolar',
      name: 'EcoSolar & Electric',
      rating: 4.8,
      jobsCompleted: 119 + delta,
      type: ['Solar PV Array', 'Battery Storage', 'RECI Registered'],
      region: ['Cork', 'Kerry', 'Limerick'],
      contact: { phone: '021-509-224', email: 'installs@ecosolarelectric.ie' },
    },
    {
      id: 'ctr_munster',
      name: 'Munster Retrofit',
      rating: 4.9,
      jobsCompleted: 205 + delta,
      type: ['External Wall', 'Attic Insulation', 'Smart Controls'],
      region: ['Clare', 'Galway', 'Limerick'],
      contact: { phone: '065-712-903', email: 'ops@munsterretrofit.ie' },
    },
  ];
}

function buildFallbackJobs(): RetrofitJobRecord[] {
  return [
    {
      job_id: 'job_2026_09_501',
      task: 'Air-to-Water Heat Pump Installation (11kW)',
      status: 'scheduled',
      scheduledDate: '2026-12-12',
      scheduledTime: '08:30',
      contractorName: 'GreenHeat Solutions',
      homeowner_id: 'V94 X2C9 (Limerick)',
    },
    {
      job_id: 'job_2026_09_502',
      task: 'Rooftop Solar PV Array (6.4kWp + 5kWh Battery)',
      status: 'in_progress',
      scheduledDate: '2026-12-09',
      scheduledTime: '09:00',
      contractorName: 'EcoSolar & Electric',
      homeowner_id: 'T12 Y5R8 (Cork)',
    },
    {
      job_id: 'job_2026_09_503',
      task: 'Attic & Pumped Cavity Wall Insulation Upgrade',
      status: 'completed',
      scheduledDate: '2026-12-06',
      scheduledTime: '10:30',
      contractorName: 'Munster Retrofit',
      homeowner_id: 'V95 K4P2 (Clare)',
    },
  ];
}

export default function ContractorDashboard({
  view = 'contractors',
}: ContractorDashboardProps) {
  const [prevPropView, setPrevPropView] = useState(view);
  const [activeView, setActiveView] = useState<
    'contractors' | 'jobs' | 'calendar'
  >(view);
  if (view !== prevPropView) {
    setPrevPropView(view);
    setActiveView(view);
  }
  const [loading, setLoading] = useState(false);
  const [syncCount, setSyncCount] = useState(1);
  const [lastSyncedAt, setLastSyncedAt] = useState(() => Date.now());
  const [source, setSource] = useState<'live' | 'fallback'>('fallback');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [contractors, setContractors] = useState<ContractorRecord[]>(() =>
    buildFallbackContractors(0),
  );
  const [jobs, setJobs] = useState<RetrofitJobRecord[]>(() =>
    loadPersistedState('contractor_jobs', buildFallbackJobs()),
  );

  const fetchData = useCallback(async (nextCount: number) => {
    const delta = getRefreshDelta(nextCount);
    let gotLive = false;
    try {
      setLoading(true);
      const cRes = await apiGet(`/api/contractors?refresh=${nextCount}`);
      if (
        cRes &&
        Array.isArray(cRes.contractors) &&
        cRes.contractors.length > 0
      ) {
        setContractors(cRes.contractors);
        gotLive = true;
      }

      const jRes = await apiGet(`/api/jobs?refresh=${nextCount}`);
      if (jRes && Array.isArray(jRes.jobs) && jRes.jobs.length > 0) {
        setJobs(jRes.jobs);
        savePersistedState('contractor_jobs', jRes.jobs);
        gotLive = true;
      }

      if (!gotLive) {
        setContractors(buildFallbackContractors(delta));
        setJobs((prev) => (prev.length > 0 ? prev : buildFallbackJobs()));
      }
      setSource(gotLive ? 'live' : 'fallback');
    } catch {
      setContractors(buildFallbackContractors(delta));
      setJobs((prev) => (prev.length > 0 ? prev : buildFallbackJobs()));
      setSource('fallback');
    } finally {
      setSyncCount(nextCount);
      setLastSyncedAt(Date.now());
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => fetchData(1));
  }, [fetchData]);

  const handleUpdateJobStatus = useCallback(
    async (
      jobId: string,
      newStatus: 'scheduled' | 'in_progress' | 'completed',
    ) => {
      const applyJobUpdate = () => {
        setJobs((prev) => {
          const next = prev.map((j) =>
            j.job_id === jobId ? { ...j, status: newStatus } : j,
          );
          savePersistedState('contractor_jobs', next);
          return next;
        });
      };

      try {
        const res = await apiPost('/api/jobs/update', {
          job_id: jobId,
          status: newStatus,
        });
        if (res && Array.isArray(res.jobs)) {
          setJobs(res.jobs);
          savePersistedState('contractor_jobs', res.jobs);
        } else {
          applyJobUpdate();
        }
        setStatusMessage(`Job ${jobId} updated to ${newStatus}.`);
        setLastSyncedAt(Date.now());
      } catch {
        applyJobUpdate();
        setStatusMessage(`Job ${jobId} updated to ${newStatus} locally.`);
        setLastSyncedAt(Date.now());
      }
    },
    [],
  );

  const tradeScheduleRows = (jobs.length > 0 ? jobs : buildFallbackJobs()).map(
    (job) => ({
      measure: job.task,
      contractor: job.contractorName,
      status:
        job.status === 'completed'
          ? 'Completed'
          : job.status === 'in_progress'
            ? 'Sign-off Uploaded'
            : 'Scheduled',
      step:
        job.status === 'completed'
          ? 'BER Cert Verified'
          : job.status === 'in_progress'
            ? 'SEAI Grant Submission Ready'
            : `Scheduled ${job.scheduledDate} @ ${job.scheduledTime}`,
    }),
  );

  return (
    <div className="flex flex-col gap-5 text-left font-sans">
      {/* Header Banner */}
      <div className="glass-card p-6 border border-purple-500/20 rounded-2xl bg-slate-900/80 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <span className="text-[10px] uppercase font-mono text-purple-400 font-bold tracking-wider">
            Phase 28 Contractor Coordination Engine
          </span>
          <h2 className="text-xl font-bold text-white mt-0.5">
            SEAI Contractor Pool & Retrofit Job Execution
          </h2>
          <SyncStatusBadge
            syncCount={syncCount}
            lastSyncedAt={lastSyncedAt}
            source={source}
          />
          {statusMessage && (
            <p className="mt-2 text-xs font-mono text-emerald-300">
              {statusMessage}
            </p>
          )}
        </div>

        {/* View Switcher */}
        <div className="flex items-center gap-2 bg-slate-950/80 p-1.5 rounded-xl border border-white/10 text-xs font-mono">
          <button
            onClick={() => setActiveView('contractors')}
            className={`px-3 py-1.5 rounded-lg font-bold transition ${
              activeView === 'contractors'
                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Contractor Pool
          </button>
          <button
            onClick={() => setActiveView('jobs')}
            className={`px-3 py-1.5 rounded-lg font-bold transition ${
              activeView === 'jobs'
                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Job Queue
          </button>
          <button
            onClick={() => setActiveView('calendar')}
            className={`px-3 py-1.5 rounded-lg font-bold transition ${
              activeView === 'calendar'
                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Trade Schedule
          </button>
          <button
            onClick={() => void fetchData(syncCount + 1)}
            disabled={loading}
            aria-label="Refresh Contractor Data"
            title="Refresh Contractor Data"
            className="p-1.5 text-slate-400 hover:text-white transition"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* VIEW 1: CONTRACTORS POOL */}
      {activeView === 'contractors' && (
        <div className="glass-card p-6 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col gap-4 font-mono text-xs">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Users size={18} className="text-purple-400" />
            Registered SEAI Trade Network Pool
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {contractors.map((c, idx) => (
              <div
                key={idx}
                className="p-4 bg-slate-950/80 border border-white/5 rounded-xl flex flex-col gap-2.5"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <span className="font-bold text-white text-sm">
                      {c.name}
                    </span>
                    <div className="flex items-center gap-2 text-[10px] text-amber-400 mt-0.5">
                      <span>{c.rating} ★ Rating</span>
                      <span className="text-slate-400">
                        • {c.jobsCompleted} Jobs Completed
                      </span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded text-[10px] uppercase font-bold">
                    SEAI Verified
                  </span>
                </div>

                <div className="flex flex-wrap gap-1 mt-1">
                  {c.type.map((t: string, i: number) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 bg-purple-500/10 text-purple-300 border border-purple-500/20 rounded text-[10px]"
                    >
                      {t}
                    </span>
                  ))}
                </div>

                <div className="flex justify-between items-center text-[11px] text-slate-400 border-t border-white/5 pt-2 mt-1">
                  <span className="flex items-center gap-1">
                    <MapPin size={12} className="text-purple-400" /> Regions:{' '}
                    {c.region.join(', ')}
                  </span>
                  <span className="flex items-center gap-1">
                    <Phone size={12} className="text-purple-400" />{' '}
                    {c.contact.phone}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VIEW 2: JOB QUEUE */}
      {activeView === 'jobs' && (
        <div className="glass-card p-6 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col gap-4 font-mono text-xs">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Wrench size={18} className="text-purple-400" />
            Active Retrofit Installation Job Queue
          </h3>

          <div className="flex flex-col gap-3">
            {jobs.map((j, idx) => (
              <div
                key={idx}
                className="p-4 bg-slate-950/80 border border-white/5 rounded-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white">{j.task}</span>
                    <span
                      className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                        j.status === 'completed'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : j.status === 'in_progress'
                            ? 'bg-sky-500/20 text-sky-300'
                            : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {j.status}
                    </span>
                    <span className="text-[10px] text-purple-300">
                      Target: {j.scheduledDate} @ {j.scheduledTime}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Contractor:{' '}
                    <strong className="text-slate-200">
                      {j.contractorName}
                    </strong>{' '}
                    | Homeowner:{' '}
                    <strong className="text-slate-200">{j.homeowner_id}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {j.status === 'scheduled' && (
                    <button
                      onClick={() =>
                        handleUpdateJobStatus(j.job_id, 'in_progress')
                      }
                      className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded text-xs font-bold transition"
                    >
                      Start Job
                    </button>
                  )}
                  {j.status === 'in_progress' && (
                    <button
                      onClick={() =>
                        handleUpdateJobStatus(j.job_id, 'completed')
                      }
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-bold transition"
                    >
                      Mark Complete
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VIEW 3: TRADE SCHEDULE */}
      {activeView === 'calendar' && (
        <div className="glass-card p-6 border border-white/10 rounded-2xl bg-slate-900/60 flex flex-col gap-4 font-mono text-xs">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Calendar size={18} className="text-purple-400" />
            Trade Schedule & SEAI Sign-off Compliance Workflow
          </h3>

          <div className="flex flex-col gap-3">
            {tradeScheduleRows.map((row, idx) => (
              <div
                key={idx}
                className="p-4 bg-slate-950/80 border border-white/5 rounded-xl flex justify-between items-center"
              >
                <div>
                  <span className="font-bold text-white">{row.measure}</span>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Assigned: {row.contractor} | Compliance: {row.step}
                  </p>
                </div>
                <span className="px-2.5 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded text-[10px] font-bold uppercase">
                  {row.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
