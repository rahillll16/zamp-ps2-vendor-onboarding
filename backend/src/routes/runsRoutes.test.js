import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createApp } from '../index.js';
import { createRunsStore } from '../store/runsStore.js';

const validPayload = {
  vendorId: 'VND-900',
  legalName: 'Vertex Systems Inc',
  country: 'US',
  address: 'Austin, TX',
  contactName: 'Alex Carter',
  contactEmail: 'ap@vertexsystems.com',
  expectedMonthlySpend: 12000,
  taxId: '84-2910456',
  taxDocProvided: true,
  taxDocText: 'IRS Form W-9 for Vertex Systems Inc. EIN: 84-2910456.',
  bankAccountHolder: 'Vertex Systems Inc',
  bankName: 'Chase Bank',
  accountNumberLast4: '3319',
  routingOrIfsc: '021000021',
  bankProofProvided: true,
  bankProofText: 'Chase Bank verification letter for Vertex Systems Inc account ending 3319.',
  complianceDocProvided: true,
};

describe('Runs API Routes', () => {
  let tmpFile;
  let app;

  beforeEach(() => {
    tmpFile = path.join(os.tmpdir(), `api-runs-${Date.now()}-${Math.random()}.json`);
    const store = createRunsStore(tmpFile);
    app = createApp(store, { forceFallback: true });
  });

  afterEach(() => {
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  });

  it('POST /api/runs executes pipeline and persists run, GET /api/runs returns it', async () => {
    const createRes = await request(app).post('/api/runs').send(validPayload);
    expect(createRes.status).toBe(201);
    expect(createRes.body.decision).toBe('APPROVED');
    expect(createRes.body.runId).toMatch(/^RUN-/);

    const listRes = await request(app).get('/api/runs');
    expect(listRes.status).toBe(200);
    expect(listRes.body.stats.total).toBe(1);
    expect(listRes.body.stats.approved).toBe(1);
    expect(listRes.body.runs).toHaveLength(1);
  });

  it('PATCH /api/runs/:id applies human override', async () => {
    const createRes = await request(app).post('/api/runs').send({
      ...validPayload,
      bankProofProvided: false,
      bankProofText: '',
    });
    const runId = createRes.body.runId;
    expect(createRes.body.decision).toBe('PENDING');

    const patchRes = await request(app).patch(`/api/runs/${runId}`).send({
      decision: 'APPROVED',
      reviewerName: 'Ops Manager',
      note: 'Verified bank letter via secure portal.',
    });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.effectiveDecision).toBe('APPROVED');
    expect(patchRes.body.humanOverride.note).toContain('Verified bank letter');
  });

  it('POST /api/runs/upload extracts text from uploaded .txt document', async () => {
    const uploadRes = await request(app)
      .post('/api/runs/upload')
      .attach('file', Buffer.from('Chase Bank Letter: Vertex Systems Inc 3319'), {
        filename: 'bank_letter.txt',
        contentType: 'text/plain',
      });

    expect(uploadRes.status).toBe(200);
    expect(uploadRes.body.sourceType).toBe('text');
    expect(uploadRes.body.text).toContain('Vertex Systems Inc');
  });
});