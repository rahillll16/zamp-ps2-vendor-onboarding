import { describe, it, expect } from 'vitest';
import { analyzeVendorRisk } from './llmAnalyst.js';

const baseSubmission = {
  legalName: 'NovaTech Solutions Pvt Ltd',
  country: 'IN',
  taxId: '29AABCU9603R1ZM',
  bankAccountHolder: 'NovaTech Solutions Pvt Ltd',
};

describe('analyzeVendorRisk', () => {
  it('approves clean submission in fallback mode', async () => {
    const stage1 = { status: 'PASS', checks: [{ id: 'required_fields', status: 'PASS' }] };
    const stage2 = {
      status: 'PASS',
      checks: [
        { id: 'tax_id_format', status: 'PASS' },
        { id: 'bank_beneficiary_match', status: 'PASS' },
      ],
    };

    const result = await analyzeVendorRisk(baseSubmission, stage1, stage2, {
      forceFallback: true,
    });
    expect(result.recommendedDecision).toBe('APPROVED');
    expect(result.riskLevel).toBe('LOW');
    expect(result.usedFallback).toBe(true);
  });

  it('rejects severe third-party bank mismatch in fallback mode', async () => {
    const stage1 = { status: 'PASS', checks: [] };
    const stage2 = {
      status: 'FAIL',
      checks: [
        {
          id: 'bank_beneficiary_match',
          status: 'FAIL',
          details: { isThirdPartyRisk: true },
        },
      ],
    };

    const result = await analyzeVendorRisk(
      { ...baseSubmission, bankAccountHolder: 'Apex Global Trading LLC' },
      stage1,
      stage2,
      { forceFallback: true }
    );
    expect(result.recommendedDecision).toBe('REJECTED');
    expect(result.riskLevel).toBe('HIGH');
    expect(result.anomalies.length).toBeGreaterThan(0);
  });

  it('routes missing documents to PENDING with specific action items', async () => {
    const stage1 = {
      status: 'WARN',
      checks: [{ id: 'bank_proof_presence', status: 'WARN', message: 'Missing bank proof' }],
    };
    const stage2 = { status: 'PASS', checks: [] };

    const result = await analyzeVendorRisk(baseSubmission, stage1, stage2, {
      forceFallback: true,
    });
    expect(result.recommendedDecision).toBe('PENDING');
    expect(result.missingOrUnclearItems.length).toBe(1);
  });

  it('parses valid structured JSON from mocked LLM', async () => {
    const mockLlmFn = async () =>
      JSON.stringify({
        riskLevel: 'LOW',
        riskScore: 5,
        recommendedDecision: 'APPROVED',
        reasoning: 'All documents and tax details align cleanly.',
        anomalies: [],
        missingOrUnclearItems: [],
      });

    const result = await analyzeVendorRisk(
      baseSubmission,
      { status: 'PASS', checks: [] },
      { status: 'PASS', checks: [] },
      { mockLlmFn }
    );
    expect(result.usedFallback).toBe(false);
    expect(result.provider).toBe('mock-llm');
    expect(result.recommendedDecision).toBe('APPROVED');
  });

  it('falls back safely when mocked LLM returns invalid JSON', async () => {
    const mockLlmFn = async () => 'not valid json {{{';
    const result = await analyzeVendorRisk(
      baseSubmission,
      { status: 'PASS', checks: [] },
      { status: 'PASS', checks: [] },
      { mockLlmFn }
    );
    expect(result.usedFallback).toBe(true);
    expect(result.recommendedDecision).toBe('APPROVED');
  });
});