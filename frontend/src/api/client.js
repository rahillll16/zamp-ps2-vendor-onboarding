const API_BASE = '/api';

async function handleJson(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchPresets() {
  const res = await fetch(`${API_BASE}/presets`);
  const data = await handleJson(res);
  return data.presets || [];
}

export async function executeOnboardingRun(submission) {
  const res = await fetch(`${API_BASE}/runs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(submission),
  });
  return handleJson(res);
}

export async function uploadDocumentFile(file) {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${API_BASE}/runs/upload`, {
    method: 'POST',
    body: formData,
  });
  return handleJson(res);
}

export async function fetchRuns({ status = 'ALL', search = '' } = {}) {
  const params = new URLSearchParams();
  if (status && status !== 'ALL') params.set('status', status);
  if (search.trim()) params.set('search', search.trim());
  const qs = params.toString() ? `?${params.toString()}` : '';
  const res = await fetch(`${API_BASE}/runs${qs}`);
  return handleJson(res);
}

export async function applyHumanOverride(runId, { decision, reviewerName, note }) {
  const res = await fetch(`${API_BASE}/runs/${encodeURIComponent(runId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision, reviewerName, note }),
  });
  return handleJson(res);
}