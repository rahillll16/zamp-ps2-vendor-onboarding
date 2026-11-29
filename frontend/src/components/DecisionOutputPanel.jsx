import { useState } from 'react';
import { Copy, Check, ShieldCheck, AlertTriangle, XCircle, UserCheck } from 'lucide-react';
import { applyHumanOverride } from '../api/client.js';

const DECISION_BADGE = {
  APPROVED: {
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: ShieldCheck,
  },
  PENDING: {
    cls: 'bg-amber-50 text-amber-700 border-amber-200',
    icon: AlertTriangle,
  },
  REJECTED: {
    cls: 'bg-rose-50 text-rose-700 border-rose-200',
    icon: XCircle,
  },
};

export default function DecisionOutputPanel({ run, onRunUpdated }) {
  const [copied, setCopied] = useState(false);
  const [reviewerName, setReviewerName] = useState('Ops Lead');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  if (!run) return null;

  const effective = run.effectiveDecision || run.decision;
  const badge = DECISION_BADGE[effective] || DECISION_BADGE.PENDING;
  const BadgeIcon = badge.icon;

  const copyText = async (text) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleOverride = async (newDecision) => {
    setSaving(true);
    try {
      const updated = await applyHumanOverride(run.runId, {
        decision: newDecision,
        reviewerName,
        note: note || `Manual ${newDecision} override via Operations UI.`,
      });
      setNote('');
      onRunUpdated?.(updated);
    } finally {
      setSaving(false);
    }
  };

  const fullEmail = `Subject: ${run.artifact.subject}\n\n${run.artifact.body}`;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-5">
      {/* Decision Header + Risk Score */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-sm font-bold border ${badge.cls}`}
          >
            <BadgeIcon className="w-4 h-4" />
            {effective}
          </span>
          {run.humanOverride && (
            <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
              Human Override (AI: {run.decision})
            </span>
          )}
        </div>

        <div className="text-right">
          <div className="text-[11px] font-medium text-slate-500">
            Risk Score ({run.riskLevel})
          </div>
          <div className="flex items-center gap-2 mt-1">
            <div className="w-28 h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200/60">
              <div
                className={`h-full rounded-full ${
                  run.riskScore >= 70
                    ? 'bg-rose-500'
                    : run.riskScore >= 30
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(100, Math.max(5, run.riskScore))}%` }}
              />
            </div>
            <span className="text-xs font-mono font-semibold text-slate-800">
              {run.riskScore}/100
            </span>
          </div>
        </div>
      </div>

      {/* Generated Communication / Artifact */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            Generated Output · {run.artifact.type.replaceAll('_', ' ')}
          </h3>
          <button
            type="button"
            onClick={() => copyText(fullEmail)}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 shadow-2xs cursor-pointer transition"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" /> Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-500" /> Copy Email
              </>
            )}
          </button>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
          <div className="text-xs font-semibold text-slate-900">
            Subject: {run.artifact.subject}
          </div>
          <pre className="text-xs text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
            {run.artifact.body}
          </pre>
        </div>

        {run.artifact.erpPayload && (
          <details className="bg-slate-50 border border-slate-200 rounded-lg p-3">
            <summary className="text-xs font-semibold text-emerald-700 cursor-pointer">
              View Vendor Master ERP Clearance Payload (JSON)
            </summary>
            <pre className="mt-2 p-2.5 bg-white border border-slate-200 rounded text-[11px] font-mono text-slate-700 overflow-x-auto">
              {JSON.stringify(run.artifact.erpPayload, null, 2)}
            </pre>
          </details>
        )}
      </div>

      {/* Human-in-the-Loop Override */}
      <div className="pt-4 border-t border-slate-100 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          <UserCheck className="w-4 h-4 text-indigo-600" />
          Human-in-the-Loop Audit Override
        </div>

        {run.humanOverride && (
          <div className="text-xs bg-indigo-50 border border-indigo-200 rounded-lg p-2.5 text-indigo-900">
            <strong>{run.humanOverride.reviewerName}</strong> set status to{' '}
            <strong>{run.humanOverride.decision}</strong>: "{run.humanOverride.note}"
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            type="text"
            value={reviewerName}
            onChange={(e) => setReviewerName(e.target.value)}
            placeholder="Reviewer name"
            className="text-xs bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:border-indigo-500"
          />
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Audit note (e.g., Verified DBA letter)"
            className="sm:col-span-2 text-xs bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleOverride('APPROVED')}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 cursor-pointer transition"
          >
            Override → Approve
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleOverride('PENDING')}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 cursor-pointer transition"
          >
            Hold → Pending
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleOverride('REJECTED')}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer transition"
          >
            Override → Reject
          </button>
        </div>
      </div>
    </div>
  );
}