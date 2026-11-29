import { describe, it, expect } from 'vitest';
import { evaluateTaxFormat } from './taxFormat.js';

describe('evaluateTaxFormat', () => {
  it('passes for valid Indian GSTIN with matching document text', () => {
    const res = evaluateTaxFormat({
      country: 'IN',
      taxId: '29AABCU9603R1ZM',
      taxDocProvided: true,
      taxDocText: 'Government of India GST Certificate. GSTIN: 29AABCU9603R1ZM issued to Acme Pvt Ltd.',
    });
    expect(res.status).toBe('PASS');
    expect(res.checks.every((c) => c.status === 'PASS')).toBe(true);
  });

  it('passes for valid US EIN', () => {
    const res = evaluateTaxFormat({
      country: 'US',
      taxId: '84-2910456',
      taxDocProvided: false,
    });
    expect(res.status).toBe('PASS');
  });

  it('flags jurisdiction conflict when US vendor enters Indian GSTIN', () => {
    const res = evaluateTaxFormat({
      country: 'US',
      taxId: '27AADCB2230M1Z2',
      taxDocProvided: true,
      taxDocText: 'GST Registration Certificate Maharashtra India 27AADCB2230M1Z2.',
    });
    expect(res.status).toBe('FAIL');
    const formatCheck = res.checks.find((c) => c.id === 'tax_id_format');
    expect(formatCheck.details.isJurisdictionMismatch).toBe(true);
    expect(formatCheck.details.detectedCountry).toBe('IN');
  });

  it('warns when Tax ID format is malformed for UK', () => {
    const res = evaluateTaxFormat({
      country: 'GB',
      taxId: '12345',
    });
    expect(res.status).toBe('WARN');
  });
});