import { describe, it, expect } from 'vitest';
import { runOnboardingPipeline } from './pipelineOrchestrator.js';

const happyVendor = {
  vendorId: 'VND-001',
  legalName: 'CloudScale India Pvt Ltd',
  country: 'IN',
  address: 'Bengaluru, Karnataka',
  contactName: 'Rohan Mehta',
  contactEmail: 'finance@cloudscale.in',
  expectedMonthlySpend: 15000,
  taxId: '29AABCU9603R1ZM',
  taxDocProvided: true,
  taxDocText: 'GST Registration Certificate for CloudScale India Pvt Ltd. GSTIN: 29AABCU9603R1ZM.',
  bankAccountHolder: 'CloudScale India Pvt Ltd',
  bankName: 'HDFC Bank',
  accountNumberLast4: '7742',
  routingOrIfsc: 'HDFC0000240',
  bankProofProvided: true,
  bankProofText: 'HDFC Bank Letter confirming account ending 7742 for CloudScale India Pvt Ltd.',
  complianceDocProvided: true,
};

describe('runOnboardingPipeline', () => {
  it('approves clean happy-path vendor across all 4 stages', async () => {
    const run = await runOnboardingPipeline(happyVendor, { forceFallback: true });
    expect(run.decision).toBe('APPROVED');
    expect(run.effectiveDecision).toBe('APPROVED');
    expect(run.stages).toHaveLength(4);
    expect(run.stages.every((s) => s.status === 'PASS')).toBe(true);
    expect(run.artifact.type).toBe('ERP_CLEARANCE');
  });

  it('rejects third-party bank beneficiary mismatch', async () => {
    const run = await runOnboardingPipeline(
      {
        ...happyVendor,
        bankAccountHolder: 'Apex Global Trading LLC',
        bankProofText: 'Bank letter for Apex Global Trading LLC account ending 9910.',
      },
      { forceFallback: true }
    );
    expect(run.decision).toBe('REJECTED');
    expect(run.riskLevel).toBe('HIGH');
    expect(run.artifact.type).toBe('REJECTION_NOTICE');
  });

  it('routes US country + Indian GSTIN conflict to PENDING', async () => {
    const run = await runOnboardingPipeline(
      {
        ...happyVendor,
        country: 'US',
        address: 'Wilmington, DE, USA',
      },
      { forceFallback: true }
    );
    expect(run.decision).toBe('PENDING');
    expect(run.artifact.type).toBe('VENDOR_FOLLOW_UP');
    expect(run.artifact.body).toContain('US');
  });

  it('routes missing bank proof + illegible tax doc to PENDING', async () => {
    const run = await runOnboardingPipeline(
      {
        ...happyVendor,
        bankProofProvided: false,
        bankProofText: '',
        taxDocText: 'GST Cert [ILLEGIBLE]',
      },
      { forceFallback: true }
    );
    expect(run.decision).toBe('PENDING');
    expect(run.artifact.actionItems.length).toBeGreaterThanOrEqual(2);
  });
});