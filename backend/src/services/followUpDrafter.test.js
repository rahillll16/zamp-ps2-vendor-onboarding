import { describe, it, expect } from 'vitest';
import { draftDecisionArtifact } from './followUpDrafter.js';

const sampleVendor = {
  vendorId: 'VND-101',
  legalName: 'Acme Cloud Pvt Ltd',
  country: 'IN',
  taxId: '29AABCU9603R1ZM',
  contactName: 'Priya Sharma',
  bankAccountHolder: 'Acme Cloud Pvt Ltd',
  bankName: 'HDFC Bank',
  routingOrIfsc: 'HDFC0001234',
  accountNumberLast4: '4821',
};

describe('draftDecisionArtifact', () => {
  it('generates ERP clearance payload when APPROVED', () => {
    const artifact = draftDecisionArtifact(sampleVendor, {
      recommendedDecision: 'APPROVED',
      reasoning: 'All checks passed.',
    });

    expect(artifact.type).toBe('ERP_CLEARANCE');
    expect(artifact.erpPayload.erpAction).toBe('CREATE_VENDOR_MASTER');
    expect(artifact.erpPayload.payoutStatus).toBe('ACTIVE');
    expect(artifact.body).toContain('Priya Sharma');
  });

  it('generates targeted follow-up email with exact action items when PENDING', () => {
    const artifact = draftDecisionArtifact(sampleVendor, {
      recommendedDecision: 'PENDING',
      reasoning: 'Missing bank proof.',
      missingOrUnclearItems: ['Upload cancelled cheque or bank letter.'],
    });

    expect(artifact.type).toBe('VENDOR_FOLLOW_UP');
    expect(artifact.actionItems).toEqual(['Upload cancelled cheque or bank letter.']);
    expect(artifact.body).toContain('1. Upload cancelled cheque or bank letter.');
  });

  it('generates compliance rejection notice when REJECTED', () => {
    const artifact = draftDecisionArtifact(sampleVendor, {
      recommendedDecision: 'REJECTED',
      reasoning: 'Unrelated third-party bank account.',
      anomalies: ['Bank holder does not match legal entity.'],
    });

    expect(artifact.type).toBe('REJECTION_NOTICE');
    expect(artifact.body).toContain('Payout activation has been halted');
    expect(artifact.body).toContain('Bank holder does not match legal entity.');
  });
});