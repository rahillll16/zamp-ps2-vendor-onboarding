import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createRunsStore } from './runsStore.js';

describe('runsStore', () => {
  let tmpFile;
  let store;

  beforeEach(() => {
    tmpFile = path.join(os.tmpdir(), `runs-test-${Date.now()}-${Math.random()}.json`);
    store = createRunsStore(tmpFile);
  });

  afterEach(() => {
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  });

  it('persists, retrieves, filters, and summarizes runs', () => {
    store.saveRun({
      runId: 'RUN-001',
      decision: 'APPROVED',
      effectiveDecision: 'APPROVED',
      submission: { legalName: 'Acme Corp', country: 'US', vendorId: 'V-1' },
    });
    store.saveRun({
      runId: 'RUN-002',
      decision: 'PENDING',
      effectiveDecision: 'PENDING',
      submission: { legalName: 'Beta Systems', country: 'IN', vendorId: 'V-2' },
    });

    expect(store.getAllRuns()).toHaveLength(2);
    expect(store.getAllRuns({ status: 'PENDING' })).toHaveLength(1);
    expect(store.getAllRuns({ search: 'acme' })).toHaveLength(1);
    expect(store.getSummaryStats()).toEqual({
      total: 2,
      approved: 1,
      pending: 1,
      rejected: 0,
    });
  });

  it('applies human reviewer override and updates effectiveDecision', () => {
    store.saveRun({
      runId: 'RUN-003',
      decision: 'PENDING',
      effectiveDecision: 'PENDING',
      submission: { legalName: 'Gamma LLC' },
    });

    const updated = store.updateHumanOverride('RUN-003', {
      decision: 'APPROVED',
      reviewerName: 'Ops Lead',
      note: 'Verified DBA letter manually.',
    });

    expect(updated.effectiveDecision).toBe('APPROVED');
    expect(updated.humanOverride.reviewerName).toBe('Ops Lead');
    expect(store.getRunById('RUN-003').effectiveDecision).toBe('APPROVED');
  });
});