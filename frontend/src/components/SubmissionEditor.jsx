import { useState } from 'react';
import { Play, Upload, Code, SlidersHorizontal, Loader2 } from 'lucide-react';
import { uploadDocumentFile } from '../api/client.js';

export default function SubmissionEditor({
  submission,
  onChange,
  onRun,
  isRunning,
}) {
  const [mode, setMode] = useState('form');
  const [jsonError, setJsonError] = useState('');
  const [uploadingField, setUploadingField] = useState('');
  const [uploadStatus, setUploadStatus] = useState('');

  const updateField = (key, value) => {
    onChange({ ...submission, [key]: value });
  };

  const handleFileUpload = async (event, targetTextKey, providedFlagKey) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingField(targetTextKey);
    setUploadStatus('');
    try {
      const result = await uploadDocumentFile(file);
      onChange({
        ...submission,
        [providedFlagKey]: true,
        [targetTextKey]: result.text,
      });
      setUploadStatus(
        `Extracted ${result.charCount} chars from ${result.filename} (${result.sourceType.toUpperCase()}).`
      );
    } catch (err) {
      setUploadStatus(`Upload error: ${err.message}`);
    } finally {
      setUploadingField('');
      event.target.value = '';
    }
  };

  const handleJsonChange = (raw) => {
    try {
      const parsed = JSON.parse(raw);
      setJsonError('');
      onChange(parsed);
    } catch (err) {
      setJsonError(err.message);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Vendor Submission Input
          </h2>
          <p className="text-xs text-slate-500">
            Edit fields, toggle raw JSON, or upload a real PDF/TXT document.
          </p>
        </div>
        <div className="flex items-center bg-slate-100 border border-slate-200 rounded-lg p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMode('form')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition cursor-pointer ${
              mode === 'form'
                ? 'bg-white text-slate-900 font-semibold shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> Form
          </button>
          <button
            type="button"
            onClick={() => setMode('json')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition cursor-pointer ${
              mode === 'json'
                ? 'bg-white text-slate-900 font-semibold shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Code className="w-3.5 h-3.5" /> JSON
          </button>
        </div>
      </div>

      {uploadStatus && (
        <div className="text-xs px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-medium">
          {uploadStatus}
        </div>
      )}

      {mode === 'json' ? (
        <div className="flex flex-col gap-2">
          <textarea
            rows={18}
            defaultValue={JSON.stringify(submission, null, 2)}
            key={submission.vendorId + submission.legalName}
            onChange={(e) => handleJsonChange(e.target.value)}
            className="w-full font-mono text-xs bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-800 focus:bg-white focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
          />
          {jsonError && <p className="text-xs text-rose-600">JSON Error: {jsonError}</p>}
        </div>
      ) : (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field
              label="Legal Entity Name *"
              value={submission.legalName || ''}
              onChange={(v) => updateField('legalName', v)}
            />
            <Field
              label="DBA / Trade Name"
              value={submission.dbaName || ''}
              onChange={(v) => updateField('dbaName', v)}
            />
            <Field
              label="Country (ISO-2: IN, US, GB, DE) *"
              value={submission.country || ''}
              onChange={(v) => updateField('country', v.toUpperCase())}
            />
            <Field
              label="Tax ID (GSTIN / EIN / VAT) *"
              value={submission.taxId || ''}
              onChange={(v) => updateField('taxId', v)}
            />
            <Field
              label="Contact Name"
              value={submission.contactName || ''}
              onChange={(v) => updateField('contactName', v)}
            />
            <Field
              label="Contact Email *"
              value={submission.contactEmail || ''}
              onChange={(v) => updateField('contactEmail', v)}
            />
          </div>

          <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field
              label="Bank Account Holder *"
              value={submission.bankAccountHolder || ''}
              onChange={(v) => updateField('bankAccountHolder', v)}
            />
            <Field
              label="Bank Name"
              value={submission.bankName || ''}
              onChange={(v) => updateField('bankName', v)}
            />
            <Field
              label="Routing / IFSC Code *"
              value={submission.routingOrIfsc || ''}
              onChange={(v) => updateField('routingOrIfsc', v)}
            />
            <Field
              label="Account Last 4 Digits"
              value={submission.accountNumberLast4 || ''}
              onChange={(v) => updateField('accountNumberLast4', v)}
            />
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-3">
            <DocField
              label="Tax Registration Document Text"
              checked={Boolean(submission.taxDocProvided)}
              onToggle={(checked) => updateField('taxDocProvided', checked)}
              text={submission.taxDocText || ''}
              onTextChange={(v) => updateField('taxDocText', v)}
              isUploading={uploadingField === 'taxDocText'}
              onUpload={(e) => handleFileUpload(e, 'taxDocText', 'taxDocProvided')}
            />
            <DocField
              label="Bank Proof Letter Text"
              checked={Boolean(submission.bankProofProvided)}
              onToggle={(checked) => updateField('bankProofProvided', checked)}
              text={submission.bankProofText || ''}
              onTextChange={(v) => updateField('bankProofText', v)}
              isUploading={uploadingField === 'bankProofText'}
              onUpload={(e) => handleFileUpload(e, 'bankProofText', 'bankProofProvided')}
            />
          </div>
        </div>
      )}

      <button
        type="button"
        disabled={isRunning || Boolean(jsonError)}
        onClick={onRun}
        className="mt-1 w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold text-sm shadow-xs transition cursor-pointer"
      >
        {isRunning ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" /> Running 4-Stage Pipeline...
          </>
        ) : (
          <>
            <Play className="w-4 h-4 fill-current" /> Run Onboarding Pipeline
          </>
        )}
      </button>
    </div>
  );
}

function Field({ label, value, onChange }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-slate-600 font-medium">{label}</span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 shadow-2xs focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 transition"
      />
    </label>
  );
}

function DocField({
  label,
  checked,
  onToggle,
  text,
  onTextChange,
  isUploading,
  onUpload,
}) {
  return (
    <div className="bg-slate-50/80 border border-slate-200 rounded-lg p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-slate-700 font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => onToggle(e.target.checked)}
            className="accent-indigo-600 rounded"
          />
          {label}
        </label>
        <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700 text-[11px] font-medium shadow-2xs cursor-pointer transition">
          {isUploading ? (
            <Loader2 className="w-3 h-3 animate-spin text-indigo-600" />
          ) : (
            <Upload className="w-3 h-3 text-slate-500" />
          )}
          Upload PDF / TXT
          <input
            type="file"
            accept=".pdf,.txt,.md,.csv,.json"
            onChange={onUpload}
            className="hidden"
          />
        </label>
      </div>
      <textarea
        rows={3}
        value={text}
        onChange={(e) => onTextChange(e.target.value)}
        placeholder="Paste extracted text or upload a real PDF/TXT file..."
        className="w-full bg-white border border-slate-200 rounded-md p-2.5 text-slate-700 font-mono text-[11px] focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
      />
    </div>
  );
}