import { describe, it, expect } from 'vitest';
import { evaluateBankMatch, computeNameSimilarity } from './bankMatch.js';

describe('evaluateBankMatch', () => {
  it('passes when bank holder matches legal name after stripping suffixes', () => {
    const res = evaluateBankMatch({
      legalName: 'NovaTech Solutions Private Limited',
      bankAccountHolder: 'NovaTech Solutions Pvt Ltd',
      accountNumberLast4: '4821',
      bankProofProvided: true,
      bankProofText: 'Bank Letter confirming account ending 4821 belongs to NovaTech Solutions Pvt Ltd.',
    });
    expect(res.status).toBe('PASS');
    expect(res.checks[0].details.bestScore).toBe(1);
  });

  it('passes when bank holder matches declared DBA name', () => {
    const res = evaluateBankMatch({
      legalName: 'Northstar Holdings Inc',
      dbaName: 'CloudPulse Analytics',
      bankAccountHolder: 'CloudPulse Analytics LLC',
    });
    expect(res.status).toBe('PASS');
    expect(res.checks[0].details.matchedAgainst).toBe('DBA Name');
  });

  it('fails with third-party risk when beneficiary is unrelated', () => {
    const res = evaluateBankMatch({
      legalName: 'NovaTech Solutions Pvt Ltd',
      bankAccountHolder: 'Apex Global Trading LLC',
    });
    expect(res.status).toBe('FAIL');
    expect(res.checks[0].details.isThirdPartyRisk).toBe(true);
    expect(computeNameSimilarity('NovaTech Solutions Pvt Ltd', 'Apex Global Trading LLC')).toBeLessThan(0.5);
  });

  it('warns on partial entity variation', () => {
    const res = evaluateBankMatch({
      legalName: 'Brightwave Logistics Inc',
      bankAccountHolder: 'Brightwave Logistics Services',
    });
    expect(res.status).toBe('WARN');
  });
});