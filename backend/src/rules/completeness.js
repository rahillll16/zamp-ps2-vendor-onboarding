const REQUIRED_FIELDS = [
    { key: 'legalName', label: 'Legal Entity Name' },
    { key: 'country', label: 'Country' },
    { key: 'taxId', label: 'Tax ID' },
    { key: 'bankAccountHolder', label: 'Bank Account Holder' },
    { key: 'routingOrIfsc', label: 'Routing / IFSC Code' },
    { key: 'contactEmail', label: 'Contact Email' },
  ];
  
  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const MIN_DOC_TEXT_LENGTH = 30;
  
  function isNonEmptyString(value) {
    return typeof value === 'string' && value.trim().length > 0;
  }
  
  const ILLEGIBLE_MARKERS = ['[illegible]', '[truncated]', '[blurry]', '[unreadable]'];

    function isIllegibleOrTruncated(text) {
    if (!isNonEmptyString(text)) return true;
    const cleaned = text.trim();
    if (cleaned.length < MIN_DOC_TEXT_LENGTH) return true;
    const lower = cleaned.toLowerCase();
    return ILLEGIBLE_MARKERS.some((marker) => lower.includes(marker));
    }
  
  /**
   * Stage 1: Checks required vendor fields, email validity, and supporting document presence/readability.
   */
  export function evaluateCompleteness(submission = {}) {
    const checks = [];
  
    // 1. Required fields check
    const missingFields = REQUIRED_FIELDS.filter(
      (f) => !isNonEmptyString(submission[f.key])
    );
  
    if (missingFields.length === 0) {
      checks.push({
        id: 'required_fields',
        label: 'Required Form Fields',
        status: 'PASS',
        message: 'All mandatory vendor, tax, banking, and contact fields are present.',
      });
    } else {
      checks.push({
        id: 'required_fields',
        label: 'Required Form Fields',
        status: 'FAIL',
        message: `Missing required fields: ${missingFields.map((f) => f.label).join(', ')}.`,
        details: { missingFields: missingFields.map((f) => f.key) },
      });
    }
  
    // 2. Contact email format
    if (isNonEmptyString(submission.contactEmail)) {
      const validEmail = EMAIL_REGEX.test(submission.contactEmail.trim());
      checks.push({
        id: 'contact_email_format',
        label: 'Contact Email Format',
        status: validEmail ? 'PASS' : 'WARN',
        field: 'contactEmail',
        message: validEmail
          ? `Valid contact email (${submission.contactEmail.trim()}).`
          : `Contact email "${submission.contactEmail}" appears malformed.`,
      });
    }
  
    // 3. Tax document presence & readability
    if (!submission.taxDocProvided) {
      checks.push({
        id: 'tax_doc_presence',
        label: 'Tax Registration Document',
        status: 'WARN',
        field: 'taxDocProvided',
        message: 'Tax registration certificate (W-9 / GST / VAT) is missing.',
      });
    } else if (isIllegibleOrTruncated(submission.taxDocText)) {
      checks.push({
        id: 'tax_doc_presence',
        label: 'Tax Registration Document',
        status: 'WARN',
        field: 'taxDocText',
        message: 'Tax document was attached, but extracted text is truncated, empty, or illegible.',
      });
    } else {
      checks.push({
        id: 'tax_doc_presence',
        label: 'Tax Registration Document',
        status: 'PASS',
        field: 'taxDocProvided',
        message: 'Tax registration document provided and readable.',
      });
    }
  
    // 4. Bank proof presence & readability
    if (!submission.bankProofProvided) {
      checks.push({
        id: 'bank_proof_presence',
        label: 'Bank Account Proof',
        status: 'WARN',
        field: 'bankProofProvided',
        message: 'Bank proof (voided check / cancelled cheque / bank letter) is missing.',
      });
    } else if (isIllegibleOrTruncated(submission.bankProofText)) {
      checks.push({
        id: 'bank_proof_presence',
        label: 'Bank Account Proof',
        status: 'WARN',
        field: 'bankProofText',
        message: 'Bank proof was attached, but extracted text is truncated, empty, or illegible.',
      });
    } else {
      checks.push({
        id: 'bank_proof_presence',
        label: 'Bank Account Proof',
        status: 'PASS',
        field: 'bankProofProvided',
        message: 'Bank account verification letter/proof provided and readable.',
      });
    }
  
    // Overall stage status
    const hasFail = checks.some((c) => c.status === 'FAIL');
    const hasWarn = checks.some((c) => c.status === 'WARN');
    const status = hasFail ? 'FAIL' : hasWarn ? 'WARN' : 'PASS';
  
    const summary =
      status === 'PASS'
        ? 'Submission is complete with all mandatory fields and readable proof documents.'
        : status === 'WARN'
        ? 'Mandatory fields present, but one or more supporting documents are missing or illegible.'
        : 'Submission is incomplete — mandatory fields are missing.';
  
    return { status, summary, checks };
  }