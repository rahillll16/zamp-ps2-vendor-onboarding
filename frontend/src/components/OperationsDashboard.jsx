import { useEffect, useState, useCallback } from 'react';
import { Search, RefreshCw, ChevronRight, X } from 'lucide-react';
import { fetchRuns } from '../api/client.js';
import LivePipelineView from './LivePipelineView.jsx';
import DecisionOutputPanel from './DecisionOutputPanel.jsx';

const STATUS_PILL = {
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function OperationsDashboard() {
  const [runs, setRuns] = useState([]);
  const [stats, setStats] = useState({ total: 0, approved: 0, pending: 0, rejected: 0 });
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selectedRun, setSelectedRun] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadRuns = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchRuns({ status: statusFilter, search });
      setRuns(data.runs || []);
      setStats(data.stats || { total: 0, approved: 0, pending: 0, rejected: 0 });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    loadRuns();
  }, [loadRuns]);

  const handleRunUpdated = (updated) => {
    setSelectedRun(updated);
    loadRuns();
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Total Runs" value={stats.total} accent="text-slate-900" />
        <KpiCard label="Approved" value={stats.approved} accent="text-emerald-600" />
        <KpiCard label="Pending Action" value={stats.pending} accent="text-amber-600" />
        <KpiCard label="Rejected" value={stats.rejected} accent="text-rose-600" />
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {['ALL', 'APPROVED', 'PENDING', 'REJECTED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                statusFilter === st
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-50 text-slate-600 hover:text-slate-900 border border-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-1 max-w-sm">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search vendor, Run ID, or country..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
            />
          </div>
          <button
            type="button"
            onClick={loadRuns}
            className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Run History Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold">Run ID</th>
                <th className="px-4 py-3 font-semibold">Vendor Entity</th>
                <th className="px-4 py-3 font-semibold">Country / Tax ID</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Risk</th>
                <th className="px-4 py-3 font-semibold">Timestamp</th>
                <th className="px-4 py-3 font-semibold text-right">Audit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {runs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    No onboarding runs found. Execute a scenario in Live Run Studio to populate history.
                  </td>
                </tr>
              ) : (
                runs.map((run) => {
                  const status = run.effectiveDecision || run.decision;
                  return (
                    <tr
                      key={run.runId}
                      onClick={() => setSelectedRun(run)}
                      className="hover:bg-slate-50/90 cursor-pointer transition"
                    >
                      <td className="px-4 py-3 font-mono font-medium text-slate-700">
                        {run.runId}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {run.submission?.legalName || 'Unknown'}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-600">
                        {run.submission?.country} · {run.submission?.taxId}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                            STATUS_PILL[status] || STATUS_PILL.PENDING
                          }`}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-700">
                        {run.riskScore}/100 ({run.riskLevel})
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {new Date(run.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <ChevronRight className="w-4 h-4 inline text-slate-400" />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Detail Drawer */}
      {selectedRun && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-3xl bg-slate-50 border-l border-slate-200 h-full overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">
                  Audit Trace · {selectedRun.submission?.legalName}
                </h3>
                <p className="text-xs text-slate-500 font-mono">{selectedRun.runId}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRun(null)}
                className="p-2 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer shadow-2xs"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <DecisionOutputPanel run={selectedRun} onRunUpdated={handleRunUpdated} />
            <LivePipelineView run={selectedRun} visibleStageCount={4} />
          </div>
        </div>
      )}
    </div>
  );
}

function KpiCard({ label, value, accent }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className={`text-2xl font-bold mt-1 font-mono ${accent}`}>{value}</div>
    </div>
  );
}