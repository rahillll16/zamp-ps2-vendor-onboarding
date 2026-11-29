import { CheckCircle2, AlertTriangle, XCircle, Clock, Cpu } from 'lucide-react';

const STATUS_STYLES = {
  PASS: {
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: CheckCircle2,
    iconColor: 'text-emerald-600',
  },
  WARN: {
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
    icon: AlertTriangle,
    iconColor: 'text-amber-500',
  },
  FAIL: {
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
    icon: XCircle,
    iconColor: 'text-rose-600',
  },
};

export default function LivePipelineView({ run, visibleStageCount = 4 }) {
  if (!run) {
    return (
      <div className="bg-white border border-dashed border-slate-300 rounded-xl p-10 text-center shadow-xs">
        <div className="w-11 h-11 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-3">
          <Cpu className="w-5 h-5 text-slate-500" />
        </div>
        <p className="text-sm font-semibold text-slate-800">
          Ready to Execute Onboarding Pipeline
        </p>
        <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
          Select a preset scenario above or edit vendor fields on the left, then click Run Onboarding Pipeline.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Live Stage Execution Trace
          </h2>
          <p className="text-xs text-slate-500">
            Run ID: <span className="font-mono font-medium text-slate-700">{run.runId}</span> · Total latency:{' '}
            <span className="font-mono font-medium text-slate-700">{run.totalDurationMs} ms</span>
          </p>
        </div>
        <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-600">
          {run.llmAnalysis?.provider || 'engine'}
        </span>
      </div>

      <div className="space-y-3">
        {run.stages.map((stage, idx) => {
          const isVisible = idx < visibleStageCount;
          if (!isVisible) {
            return (
              <div
                key={stage.stageNumber}
                className="border border-slate-200 bg-slate-50 rounded-lg p-3.5 animate-pulse flex items-center justify-between"
              >
                <span className="text-xs font-medium text-slate-500">
                  Stage {stage.stageNumber}: {stage.name} — Executing...
                </span>
                <Clock className="w-3.5 h-3.5 text-slate-400" />
              </div>
            );
          }

          const style = STATUS_STYLES[stage.status] || STATUS_STYLES.PASS;
          const Icon = style.icon;

          return (
            <div
              key={stage.stageNumber}
              className="border border-slate-200 bg-slate-50/50 rounded-lg p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Icon className={`w-4 h-4 shrink-0 ${style.iconColor}`} />
                  <h3 className="text-sm font-semibold text-slate-900">
                    Stage {stage.stageNumber} · {stage.name}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-slate-500">
                    {stage.durationMs} ms
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${style.badge}`}
                  >
                    {stage.status}
                  </span>
                </div>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">{stage.summary}</p>

              {stage.checks?.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {stage.checks.map((check) => {
                    const cStyle = STATUS_STYLES[check.status] || STATUS_STYLES.PASS;
                    const CIcon = cStyle.icon;
                    return (
                      <div
                        key={check.id}
                        className="flex items-start gap-2 text-xs bg-white border border-slate-200/80 rounded-md px-3 py-2"
                      >
                        <CIcon className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${cStyle.iconColor}`} />
                        <div>
                          <span className="font-semibold text-slate-800">{check.label}: </span>
                          <span className="text-slate-600">{check.message}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}