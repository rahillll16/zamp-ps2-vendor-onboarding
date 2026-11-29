import { GoogleGenAI } from '@google/genai';
import OpenAI from 'openai';

const VALID_DECISIONS = new Set(['APPROVED', 'PENDING', 'REJECTED']);
const VALID_RISK_LEVELS = new Set(['LOW', 'MEDIUM', 'HIGH']);

function buildPrompt(submission, stage1Result, stage2Result) {
  return `You are a Senior Vendor Onboarding & Financial Risk Analyst.
Evaluate the following vendor onboarding submission and deterministic rule findings.

POLICY:
- APPROVED: All mandatory fields & readable docs present, tax ID valid for jurisdiction, bank holder matches legal/DBA entity (or valid authorization doc provided), no high-risk anomalies.
- PENDING: Fixable gaps (missing/illegible proof docs, partial name discrepancy needing authorization, or tax ID/jurisdiction conflict needing clarification).
- REJECTED: Severe/irreconcilable risk (unrelated third-party bank account with no authorization and/or contradictory bank proof, fraud/payment-diversion risk, or policy breach).

SUBMISSION:
${JSON.stringify(submission, null, 2)}

STAGE 1 (COMPLETENESS) CHECKS:
${JSON.stringify(stage1Result.checks, null, 2)}

STAGE 2 (TAX & BANKING RULES) CHECKS:
${JSON.stringify(stage2Result.checks, null, 2)}

Respond ONLY with valid JSON matching this exact schema:
{
  "riskLevel": "LOW" | "MEDIUM" | "HIGH",
  "riskScore": 0-100,
  "recommendedDecision": "APPROVED" | "PENDING" | "REJECTED",
  "reasoning": "Concise 2-3 sentence audit explanation citing exact findings.",
  "anomalies": ["list of detected risk anomalies or contradictions"],
  "missingOrUnclearItems": ["exact items vendor must fix or provide, empty if APPROVED/REJECTED"]
}`;
}

function runDeterministicFallback(submission, stage1Result, stage2Result) {
  const allChecks = [...(stage1Result.checks || []), ...(stage2Result.checks || [])];
  const anomalies = [];
  const missingOrUnclearItems = [];

  const bankCheck = allChecks.find((c) => c.id === 'bank_beneficiary_match');
  const taxCheck = allChecks.find((c) => c.id === 'tax_id_format');
  const reqCheck = allChecks.find((c) => c.id === 'required_fields');
  const taxDocCheck = allChecks.find((c) => c.id === 'tax_doc_presence');
  const bankProofCheck = allChecks.find((c) => c.id === 'bank_proof_presence');
  const bankDocCross = allChecks.find((c) => c.id === 'bank_doc_cross_check');
  const taxDocCross = allChecks.find((c) => c.id === 'tax_doc_cross_check');

  const hasAuthorizationEvidence = /authorization|subsidiary|parent company|dba|doing business as/i.test(
    `${submission.complianceDocText || ''} ${submission.bankProofText || ''}`
  );

  // Severe third-party bank diversion risk -> REJECTED
  if (bankCheck?.details?.isThirdPartyRisk && !hasAuthorizationEvidence) {
    anomalies.push(
      `Bank beneficiary "${submission.bankAccountHolder}" is unrelated to legal entity "${submission.legalName}" with no third-party payout authorization.`
    );
    if (bankDocCross?.status === 'WARN') {
      anomalies.push('Bank verification letter does not reconcile with the contracting legal entity.');
    }
    return {
      riskLevel: 'HIGH',
      riskScore: 90,
      recommendedDecision: 'REJECTED',
      reasoning: `Rejected due to high payment-diversion risk. Bank account holder "${submission.bankAccountHolder}" does not match legal entity "${submission.legalName}", and no verified parent/subsidiary or third-party authorization was supplied.`,
      anomalies,
      missingOrUnclearItems: [],
      usedFallback: true,
      provider: 'deterministic-fallback',
    };
  }

  // Collect fixable gaps for PENDING
  if (reqCheck?.status === 'FAIL') {
    missingOrUnclearItems.push(reqCheck.message);
  }

  if (taxCheck?.details?.isJurisdictionMismatch) {
    anomalies.push(taxCheck.message);
    missingOrUnclearItems.push(
      `Confirm contracting legal entity jurisdiction (${submission.country}) and provide a valid ${submission.country} tax registration document (e.g., W-9/EIN for US, GSTIN for IN).`
    );
  } else if (taxCheck?.status === 'WARN' || taxCheck?.status === 'FAIL') {
    missingOrUnclearItems.push(taxCheck.message);
  }

  if (taxDocCheck?.status === 'WARN') {
    missingOrUnclearItems.push(
      'Provide a clear, complete copy of your official Tax Registration Certificate (W-9, GST, or VAT certificate).'
    );
  }

  if (bankProofCheck?.status === 'WARN') {
    missingOrUnclearItems.push(
      'Provide a clear bank verification document (voided check, cancelled cheque, or signed bank letterhead) showing account holder name and routing/IFSC details.'
    );
  }

  if (bankCheck?.status === 'WARN') {
    anomalies.push(bankCheck.message);
    missingOrUnclearItems.push(
      `Provide DBA or trade-name authorization linking "${submission.bankAccountHolder}" to "${submission.legalName}".`
    );
  }

  if (taxDocCross?.status === 'WARN') {
    anomalies.push(taxDocCross.message);
    missingOrUnclearItems.push(
      `Verify Tax ID "${submission.taxId}" matches the attached tax document.`
    );
  }

  if (bankDocCross?.status === 'WARN') {
    anomalies.push(bankDocCross.message);
    missingOrUnclearItems.push(
      'Ensure the attached bank letter matches the submitted account holder name and last 4 account digits.'
    );
  }

  if (missingOrUnclearItems.length > 0) {
    const score = Math.min(72, 35 + missingOrUnclearItems.length * 12 + anomalies.length * 8);
    return {
      riskLevel: 'MEDIUM',
      riskScore: score,
      recommendedDecision: 'PENDING',
      reasoning: `Placed in PENDING status for vendor clarification. Found ${missingOrUnclearItems.length} fixable gap(s) and ${anomalies.length} cross-field anomaly/anomalies requiring supporting proof before payout activation.`,
      anomalies,
      missingOrUnclearItems,
      usedFallback: true,
      provider: 'deterministic-fallback',
    };
  }

  return {
    riskLevel: 'LOW',
    riskScore: 8,
    recommendedDecision: 'APPROVED',
    reasoning: `All deterministic completeness, tax jurisdiction (${submission.country}), bank beneficiary match, and document cross-checks passed with zero anomalies. Vendor is cleared for ERP activation.`,
    anomalies: [],
    missingOrUnclearItems: [],
    usedFallback: true,
    provider: 'deterministic-fallback',
  };
}

function parseAndValidateLlmJson(rawText, providerName) {
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  const parsed = JSON.parse(cleaned);
  if (
    !VALID_DECISIONS.has(parsed.recommendedDecision) ||
    !VALID_RISK_LEVELS.has(parsed.riskLevel) ||
    typeof parsed.reasoning !== 'string'
  ) {
    throw new Error('LLM JSON response did not match required schema.');
  }

  return {
    riskLevel: parsed.riskLevel,
    riskScore: Math.max(0, Math.min(100, Number(parsed.riskScore) || 0)),
    recommendedDecision: parsed.recommendedDecision,
    reasoning: parsed.reasoning.trim(),
    anomalies: Array.isArray(parsed.anomalies) ? parsed.anomalies : [],
    missingOrUnclearItems: Array.isArray(parsed.missingOrUnclearItems)
      ? parsed.missingOrUnclearItems
      : [],
    usedFallback: false,
    provider: providerName,
  };
}

async function callConfiguredLlm(prompt) {
  const provider = (process.env.LLM_PROVIDER || 'gemini').toLowerCase();

  if (provider === 'openai' && process.env.OPENAI_API_KEY) {
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const completion = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      response_format: { type: 'json_object' },
      temperature: 0.1,
      messages: [{ role: 'user', content: prompt }],
    });
    return {
      text: completion.choices[0]?.message?.content || '',
      provider: `openai:${process.env.OPENAI_MODEL || 'gpt-4o-mini'}`,
    };
  }

  if (process.env.GEMINI_API_KEY) {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: { responseMimeType: 'application/json', temperature: 0.1 },
    });
    return { text: response.text || '', provider: `gemini:${model}` };
  }

  return null;
}

/**
 * Stage 3: Synthesizes deterministic findings + raw document text using an LLM with safe fallback.
 */
export async function analyzeVendorRisk(
  submission,
  stage1Result,
  stage2Result,
  options = {}
) {
  const { forceFallback = false, mockLlmFn = null } = options;

  if (forceFallback) {
    return runDeterministicFallback(submission, stage1Result, stage2Result);
  }

  const prompt = buildPrompt(submission, stage1Result, stage2Result);

  try {
    if (mockLlmFn) {
      const raw = await mockLlmFn(prompt);
      return parseAndValidateLlmJson(raw, 'mock-llm');
    }

    const llmResponse = await callConfiguredLlm(prompt);
    if (llmResponse && llmResponse.text) {
      return parseAndValidateLlmJson(llmResponse.text, llmResponse.provider);
    }
  } catch (err) {
    console.warn(`[llmAnalyst] Falling back to deterministic mode: ${err.message}`);
  }

  return runDeterministicFallback(submission, stage1Result, stage2Result);
}