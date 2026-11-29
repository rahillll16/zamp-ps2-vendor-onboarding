import { Sparkles } from 'lucide-react';

export default function PresetBar({ presets, activePresetId, onSelect }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
      <div className="flex items-center gap-2 mb-3">
        <Sparkles className="w-4 h-4 text-indigo-600" />
        <h2 className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
          Demo Scenarios (1-Click Load)
        </h2>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {presets.map((preset) => {
          const isActive = preset.id === activePresetId;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelect(preset)}
              className={`text-left p-3.5 rounded-lg border transition cursor-pointer ${
                isActive
                  ? 'bg-indigo-50/70 border-indigo-500 ring-1 ring-indigo-500/20 text-slate-900'
                  : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:bg-white hover:border-slate-300 hover:shadow-xs'
              }`}
            >
              <div className="text-xs font-semibold text-slate-900">
                {preset.label}
              </div>
              <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                {preset.description}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}