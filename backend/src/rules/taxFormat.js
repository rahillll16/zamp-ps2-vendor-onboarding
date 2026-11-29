const TAX_PATTERNS = {
    IN: [
      {
        type: 'India GSTIN',
        regex: /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/,
        example: '29AABCU9603R1ZM',
      },
      {
        type: 'India PAN',
        regex: /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/,
        example: 'AABCU9603R',
      },
    ],
    US: [
      {
        type: 'US EIN',
        regex: /^\d{2}-\d{7}$/,
        example: '12-3456789',
      },
    ],
    GB: [
      {
        type: 'UK VAT',
        regex: /^GB(?:\d{9}|\d{12}|GD\d{3}|HA\d{3})$/,
        example: 'GB123456789',
      },
    ],
    DE: [
      {
        type: 'Germany VAT (USt-IdNr)',
        regex: /^DE\d{9}$/,
        example: 'DE123456789',
      },
    ],
    EU: [
      {
        type: 'EU VAT',
        regex: /^[A-Z]{2}[A-Z0-9]{8,12}$/,
        example: 'FR12345678901',
      },
    ],
  };
  
  function detectMatchingJurisdiction(normalizedTaxId) {
    for (const [countryCode, rules] of Object.entries(TAX_PATTERNS)) {
      if (countryCode === 'EU') continue;
      for (const rule of rules) {
        if (rule.regex.test(normalizedTaxId)) {
          return { countryCode, type: rule.type };
        }
      }
    }
    return null;
  }
  
  /**
   * Stage 2a: Validates Tax ID format against declared country and flags cross-jurisdiction mismatches.
   */
  export function evaluateTaxFormat(submission = {}) {
    const country = (submission.country || '').trim().toUpperCase();
    const rawTaxId = (submission.taxId || '').trim().toUpperCase();
    const checks = [];
  
    if (!country || !rawTaxId) {
      checks.push({
        id: 'tax_id_format',
        label: 'Tax ID Format & Jurisdiction',
        status: 'FAIL',
        field: 'taxId',
        message: 'Country or Tax ID is missing; cannot validate tax jurisdiction.',
      });
      return { status: 'FAIL', checks };
    }
  
    const countryRules = TAX_PATTERNS[country];
  
    if (!countryRules) {
      // Fallback generic check for unsupported ISO countries
      const genericValid = /^[A-Z0-9-]{6,20}$/.test(rawTaxId);
      checks.push({
        id: 'tax_id_format',
        label: 'Tax ID Format & Jurisdiction',
        status: genericValid ? 'PASS' : 'WARN',
        field: 'taxId',
        message: genericValid
          ? `No strict regex configured for ${country}; passed generic alphanumeric tax ID check.`
          : `Tax ID "${rawTaxId}" has unusual characters for country ${country}.`,
      });
    } else {
      const matchedRule = countryRules.find((r) => r.regex.test(rawTaxId));
  
      if (matchedRule) {
        checks.push({
          id: 'tax_id_format',
          label: 'Tax ID Format & Jurisdiction',
          status: 'PASS',
          field: 'taxId',
          message: `Valid ${matchedRule.type} format for declared country ${country}.`,
          details: { matchedType: matchedRule.type, country },
        });
      } else {
        const otherMatch = detectMatchingJurisdiction(rawTaxId);
        if (otherMatch && otherMatch.countryCode !== country) {
          checks.push({
            id: 'tax_id_format',
            label: 'Tax ID Format & Jurisdiction',
            status: 'FAIL',
            field: 'taxId',
            message: `Jurisdiction conflict: declared country is ${country}, but Tax ID "${rawTaxId}" matches ${otherMatch.type} (${otherMatch.countryCode}).`,
            details: {
              declaredCountry: country,
              detectedCountry: otherMatch.countryCode,
              detectedType: otherMatch.type,
              isJurisdictionMismatch: true,
            },
          });
        } else {
          const expected = countryRules.map((r) => `${r.type} (e.g. ${r.example})`).join(' or ');
          checks.push({
            id: 'tax_id_format',
            label: 'Tax ID Format & Jurisdiction',
            status: 'WARN',
            field: 'taxId',
            message: `Tax ID "${rawTaxId}" does not match expected ${country} format: ${expected}.`,
            details: { declaredCountry: country, expected },
          });
        }
      }
    }
  
    // Cross-check if Tax ID appears in attached tax document text
    if (submission.taxDocProvided && submission.taxDocText && submission.taxDocText.trim().length >= 30) {
      const docUpper = submission.taxDocText.toUpperCase();
      const idFoundInDoc = docUpper.includes(rawTaxId);
      checks.push({
        id: 'tax_doc_cross_check',
        label: 'Tax Document Cross-Check',
        status: idFoundInDoc ? 'PASS' : 'WARN',
        field: 'taxDocText',
        message: idFoundInDoc
          ? `Submitted Tax ID (${rawTaxId}) confirmed in attached tax document.`
          : `Submitted Tax ID (${rawTaxId}) was not found verbatim in the attached tax document.`,
      });
    }
  
    const hasFail = checks.some((c) => c.status === 'FAIL');
    const hasWarn = checks.some((c) => c.status === 'WARN');
    return { status: hasFail ? 'FAIL' : hasWarn ? 'WARN' : 'PASS', checks };
  }