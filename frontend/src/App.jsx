import { useEffect, useState } from 'react';
import { ShieldCheck, Play, LayoutDashboard } from 'lucide-react';
import { fetchPresets, executeOnboardingRun } from './api/client.js';
import PresetBar from './components/PresetBar.jsx';
import SubmissionEditor from './components/SubmissionEditor.jsx';
import LivePipelineView from './components/LivePipelineView.jsx';
import DecisionOutputPanel from './components/DecisionOutputPanel.jsx';
import OperationsDashboard from './components/OperationsDashboard.jsx';

export default function App() {
  const [view, setView] = useState('studio');
  const [presets, setPresets] = useState([]);
  const [activePresetId, setActivePresetId] = useState('');
  const [submission, setSubmission] = useState({});
  const [currentRun, setCurrentRun] = useState(null);
  const [visibleStages, setVisibleStages] = useState(4);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchPresets()
      .then((list) => {
        setPresets(list);
        if (list.length > 0) {
          setActivePresetId(list[0].id);
          setSubmission(list[0].payload);
        }
      })
      .catch((err) => setError(`Could not load presets: ${err.message}`));
  }, []);

  const handleSelectPreset = (preset) => {
    setActivePresetId(preset.id);
    setSubmission(preset.payload);
    setCurrentRun(null);
    setError('');
  };

  const handleRunPipeline = async () => {
    setIsRunning(true);
    setError('');
    setVisibleStages(0);
    try {
      const run = await executeOnboardingRun(submission);
      setCurrentRun(run);
      for (let i = 1; i <= run.stages.length; i++) {
        await new Promise((r) => setTimeout(r, 180));
        setVisibleStages(i);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-900 flex items-center justify-center shadow-xs">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-semibold tracking-tight text-slate-900">
                Zamp PS-2 · Vendor Onboarding Engine
              </h1>
              <p className="text-xs text-slate-500">
                Deterministic Policy Rules + AI Risk Triage
              </p>
            </div>
          </div>

          <nav className="flex items-center bg-slate-100 border border-slate-200/80 rounded-lg p-1 text-xs">
            <button
              type="button"
              onClick={() => setView('studio')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-md font-medium transition cursor-pointer ${
                view === 'studio'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Play className="w-3.5 h-3.5" /> Live Run Studio
            </button>
            <button
              type="button"
              onClick={() => setView('dashboard')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-md font-medium transition cursor-pointer ${
                view === 'dashboard'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5" /> Operations Dashboard
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
        {error && (
          <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        {view === 'studio' ? (
          <>
            <PresetBar
              presets={presets}
              activePresetId={activePresetId}
              onSelect={handleSelectPreset}
            />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5">
                <SubmissionEditor
                  submission={submission}
                  onChange={setSubmission}
                  onRun={handleRunPipeline}
                  isRunning={isRunning}
                />
              </div>
              <div className="lg:col-span-7 space-y-6">
                <LivePipelineView
                  run={currentRun}
                  visibleStageCount={visibleStages}
                />
                {visibleStages >= 4 && (
                  <DecisionOutputPanel
                    run={currentRun}
                    onRunUpdated={setCurrentRun}
                  />
                )}
              </div>
            </div>
          </>
        ) : (
          <OperationsDashboard />
        )}
      </main>
    </div>
  );
}