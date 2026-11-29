import { describe, it, expect } from 'vitest';
import { evaluateCompleteness } from './completeness.js';

const validSubmission = {
  legalName: 'Acme Cloud Pvt Ltd',
  country: 'IN',
  taxId: '29AABCU9603R1ZM',
  bankAccountHolder: 'Acme Cloud Pvt Ltd',
  routingOrIfsc: 'HDFC0001234',
  contactEmail: 'finance@acmecloud.in',
  taxDocProvided: true,
  taxDocText: 'GST Registration Certificate for Acme Cloud Pvt Ltd. GSTIN: 29AABCU9603R1ZM.',
  bankProofProvided: true,
  bankProofText: 'HDFC Bank Confirmation Letter. Account Holder: Acme Cloud Pvt Ltd. IFSC: HDFC0001234.',
};

describe('evaluateCompleteness', () => {
  it('returns PASS when all required fields and readable docs are present', () => {
    const result = evaluateCompleteness(validSubmission);
    console.log(result.checks);
    expect(result.status).toBe('PASS');
    expect(result.checks.every((c) => c.status === 'PASS')).toBe(true);
  });

  it('returns FAIL when mandatory fields are missing', () => {
    const result = evaluateCompleteness({ ...validSubmission, legalName: '', taxId: '' });
    expect(result.status).toBe('FAIL');
    const reqCheck = result.checks.find((c) => c.id === 'required_fields');
    expect(reqCheck.status).toBe('FAIL');
    expect(reqCheck.details.missingFields).toEqual(['legalName', 'taxId']);
  });

  it('returns WARN when bank proof is missing or tax doc text is illegible', () => {
    const result = evaluateCompleteness({
      ...validSubmission,
      bankProofProvided: false,
      bankProofText: '',
      taxDocText: 'GST Cert [ILLEGIBLE]...',
    });
    expect(result.status).toBe('WARN');
    expect(result.checks.find((c) => c.id === 'bank_proof_presence').status).toBe('WARN');
    expect(result.checks.find((c) => c.id === 'tax_doc_presence').status).toBe('WARN');
  });
});