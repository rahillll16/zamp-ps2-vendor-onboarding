/**
 * Stage 4: Generates downstream artifacts based on the final decision:
 * - APPROVED -> ERP Vendor Master clearance payload + welcome confirmation
 * - PENDING  -> Targeted vendor follow-up email with exact action items
 * - REJECTED -> Auditable compliance rejection notice halting payout activation
 */
export function draftDecisionArtifact(
    submission,
    llmAnalysis,
    stage1Result = { checks: [] },
    stage2Result = { checks: [] }
  ) {
    const decision = llmAnalysis.recommendedDecision;
    const contactName = submission.contactName || 'Vendor Onboarding Team';
    const legalName = submission.legalName || 'Vendor';
  
    if (decision === 'APPROVED') {
      const erpPayload = {
        erpAction: 'CREATE_VENDOR_MASTER',
        vendorId: submission.vendorId || 'VND-NEW',
        legalName: submission.legalName,
        dbaName: submission.dbaName || null,
        country: submission.country,
        taxId: submission.taxId,
        beneficiaryName: submission.bankAccountHolder,
        bankName: submission.bankName || 'N/A',
        routingOrIfsc: submission.routingOrIfsc,
        accountLast4: submission.accountNumberLast4 || 'XXXX',
        payoutStatus: 'ACTIVE',
        approvedAt: new Date().toISOString(),
      };
  
      return {
        type: 'ERP_CLEARANCE',
        subject: `Onboarding Approved: ${legalName} (${erpPayload.vendorId})`,
        body: [
          `Hi ${contactName},`,
          '',
          `We are pleased to confirm that ${legalName} has passed all compliance, tax, and banking verification checks and is now approved in our Vendor Master.`,
          '',
          `Vendor ID: ${erpPayload.vendorId}`,
          `Tax ID (${submission.country}): ${submission.taxId}`,
          `Verified Payout Beneficiary: ${submission.bankAccountHolder} (Account ending ${erpPayload.accountLast4})`,
          '',
          'Your account is now active for invoicing and scheduled payouts.',
          '',
          'Best regards,',
          'Vendor Operations & Procurement Team',
        ].join('\n'),
        erpPayload,
      };
    }
  
    if (decision === 'REJECTED') {
      const failedChecks = [
        ...(stage1Result.checks || []),
        ...(stage2Result.checks || []),
      ]
        .filter((c) => c.status === 'FAIL')
        .map((c) => `${c.label}: ${c.message}`);
  
      const reasons =
        llmAnalysis.anomalies?.length > 0 ? llmAnalysis.anomalies : failedChecks;
  
      const bulletList = reasons.map((r, idx) => `${idx + 1}. ${r}`).join('\n');
  
      return {
        type: 'REJECTION_NOTICE',
        subject: `Compliance Hold / Onboarding Rejected: ${legalName}`,
        body: [
          `Hi ${contactName},`,
          '',
          `We are unable to approve the vendor onboarding request for ${legalName} at this time. Payout activation has been halted due to the following compliance/risk findings:`,
          '',
          bulletList || '1. Critical entity or banking verification failure.',
          '',
          `Audit Summary: ${llmAnalysis.reasoning}`,
          '',
          'If you believe this was triggered in error, please submit a fresh onboarding packet with official legal authorization and matching bank documentation through our procurement portal.',
          '',
          'Regards,',
          'Risk & Vendor Compliance Team',
        ].join('\n'),
        actionItems: reasons,
      };
    }
  
    // Default: PENDING -> Targeted follow-up email
    const fallbackItems = [
      ...(stage1Result.checks || []),
      ...(stage2Result.checks || []),
    ]
      .filter((c) => c.status !== 'PASS')
      .map((c) => c.message);
  
    const actionItems =
      llmAnalysis.missingOrUnclearItems?.length > 0
        ? llmAnalysis.missingOrUnclearItems
        : fallbackItems;
  
    const bullets = actionItems.map((item, idx) => `${idx + 1}. ${item}`).join('\n');
  
    return {
      type: 'VENDOR_FOLLOW_UP',
      subject: `Action Required: Complete Onboarding for ${legalName}`,
      body: [
        `Hi ${contactName},`,
        '',
        `Thank you for submitting your vendor onboarding details for ${legalName}. Before we can activate your account for payouts, we need quick clarification on the following item(s):`,
        '',
        bullets,
        '',
        'Please reply directly to this email with the updated information or clear PDF/scan copies. Once verified, we will complete your onboarding within 1 business day.',
        '',
        'Best regards,',
        'Vendor Operations Team',
      ].join('\n'),
      actionItems,
    };
  }