import { v4 as uuidv4 } from 'uuid';
import { evaluateCompleteness } from '../rules/completeness.js';
import { evaluateTaxFormat } from '../rules/taxFormat.js';
import { evaluateBankMatch } from '../rules/bankMatch.js';
import { analyzeVendorRisk } from './llmAnalyst.js';
import { draftDecisionArtifact } from './followUpDrafter.js';

function combineStatus(statuses) {
  if (statuses.includes('FAIL')) return 'FAIL';
  if (statuses.includes('WARN')) return 'WARN';
  return 'PASS';
}

/**
 * Executes the 4-stage vendor onboarding pipeline and returns a full auditable run trace.
 */
export async function runOnboardingPipeline(submission, options = {}) {
  const pipelineStart = performance.now();
  const stages = [];

  // Stage 1: Ingestion & Completeness
  const s1Start = performance.now();
  const stage1Result = evaluateCompleteness(submission);
  const s1Duration = Math.max(1, Math.round(performance.now() - s1Start));

  stages.push({
    stageNumber: 1,
    name: 'Ingestion & Completeness Check',
    status: stage1Result.status,
    durationMs: s1Duration,
    summary: stage1Result.summary,
    checks: stage1Result.checks,
  });

  // Stage 2: Deterministic Format & Cross-Field Rules
  const s2Start = performance.now();
  const taxResult = evaluateTaxFormat(submission);
  const bankResult = evaluateBankMatch(submission);
  const stage2Checks = [...taxResult.checks, ...bankResult.checks];
  const stage2Status = combineStatus([taxResult.status, bankResult.status]);
  const s2Duration = Math.max(1, Math.round(performance.now() - s2Start));

  const stage2Summary =
    stage2Status === 'PASS'
      ? 'Tax jurisdiction format, beneficiary name similarity, and document cross-checks all passed.'
      : stage2Status === 'WARN'
      ? 'Minor format or document cross-check discrepancies flagged for review.'
      : 'Critical deterministic rule failure detected (tax jurisdiction or third-party bank mismatch).';

  const stage2Result = { status: stage2Status, checks: stage2Checks };

  stages.push({
    stageNumber: 2,
    name: 'Deterministic Format & Cross-Field Rules',
    status: stage2Status,
    durationMs: s2Duration,
    summary: stage2Summary,
    checks: stage2Checks,
  });

  // Stage 3: AI Risk & Credibility Synthesis
  const s3Start = performance.now();
  const llmAnalysis = await analyzeVendorRisk(
    submission,
    stage1Result,
    stage2Result,
    options
  );
  const s3Duration = Math.max(1, Math.round(performance.now() - s3Start));

  const stage3Status =
    llmAnalysis.recommendedDecision === 'APPROVED'
      ? 'PASS'
      : llmAnalysis.recommendedDecision === 'PENDING'
      ? 'WARN'
      : 'FAIL';

  stages.push({
    stageNumber: 3,
    name: 'AI Risk & Credibility Synthesis',
    status: stage3Status,
    durationMs: s3Duration,
    summary: llmAnalysis.reasoning,
    checks: [
      {
        id: 'llm_risk_verdict',
        label: `Risk Verdict (${llmAnalysis.provider})`,
        status: stage3Status,
        message: `Decision: ${llmAnalysis.recommendedDecision} | Risk: ${llmAnalysis.riskLevel} (${llmAnalysis.riskScore}/100)`,
        details: {
          anomalies: llmAnalysis.anomalies,
          missingOrUnclearItems: llmAnalysis.missingOrUnclearItems,
          usedFallback: llmAnalysis.usedFallback,
        },
      },
    ],
    metadata: {
      provider: llmAnalysis.provider,
      usedFallback: llmAnalysis.usedFallback,
      riskScore: llmAnalysis.riskScore,
    },
  });

  // Stage 4: Action & Communication Generation
  const s4Start = performance.now();
  const artifact = draftDecisionArtifact(
    submission,
    llmAnalysis,
    stage1Result,
    stage2Result
  );
  const s4Duration = Math.max(1, Math.round(performance.now() - s4Start));

  stages.push({
    stageNumber: 4,
    name: 'Action & Communication Generation',
    status: 'PASS',
    durationMs: s4Duration,
    summary: `Generated ${artifact.type.replaceAll('_', ' ')}: "${artifact.subject}".`,
    checks: [
      {
        id: 'artifact_generated',
        label: 'Downstream Output Artifact',
        status: 'PASS',
        message: `Prepared ${artifact.type} ready for operations execution.`,
      },
    ],
  });

  const now = new Date().toISOString();
  const totalDurationMs = Math.max(1, Math.round(performance.now() - pipelineStart));

  return {
    runId: `RUN-${uuidv4().slice(0, 8).toUpperCase()}`,
    createdAt: now,
    updatedAt: now,
    submission,
    decision: llmAnalysis.recommendedDecision,
    effectiveDecision: llmAnalysis.recommendedDecision,
    riskLevel: llmAnalysis.riskLevel,
    riskScore: llmAnalysis.riskScore,
    totalDurationMs,
    stages,
    llmAnalysis,
    artifact,
  };
}