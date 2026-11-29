const LEGAL_SUFFIXES = new Set([
    'pvt', 'private', 'ltd', 'limited', 'llc', 'inc', 'incorporated',
    'corp', 'corporation', 'llp', 'co', 'company', 'plc', 'gmbh', 'sa', 'bv',
  ]);
  
  export function normalizeEntityName(name = '') {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((token) => token && !LEGAL_SUFFIXES.has(token))
      .join(' ')
      .trim();
  }
  
  export function levenshteinDistance(a, b) {
    const m = a.length;
    const n = b.length;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
  
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(
          dp[i - 1][j] + 1,
          dp[i][j - 1] + 1,
          dp[i - 1][j - 1] + cost
        );
      }
    }
    return dp[m][n];
  }
  
  export function computeNameSimilarity(nameA, nameB) {
    const normA = normalizeEntityName(nameA);
    const normB = normalizeEntityName(nameB);
  
    if (!normA || !normB) return 0;
    if (normA === normB) return 1;
  
    // Normalized Levenshtein similarity
    const maxLen = Math.max(normA.length, normB.length);
    const editSim = 1 - levenshteinDistance(normA, normB) / maxLen;
  
    // Token overlap (Jaccard)
    const setA = new Set(normA.split(' '));
    const setB = new Set(normB.split(' '));
    const intersection = [...setA].filter((t) => setB.has(t)).length;
    const union = new Set([...setA, ...setB]).size;
    const tokenSim = union > 0 ? intersection / union : 0;
  
    return Number((0.6 * editSim + 0.4 * tokenSim).toFixed(2));
  }
  
  /**
   * Stage 2b: Compares bankAccountHolder against legalName / dbaName and cross-checks bankProofText.
   */
  export function evaluateBankMatch(submission = {}) {
    const checks = [];
    const holder = (submission.bankAccountHolder || '').trim();
    const legal = (submission.legalName || '').trim();
    const dba = (submission.dbaName || '').trim();
  
    if (!holder || !legal) {
      checks.push({
        id: 'bank_beneficiary_match',
        label: 'Bank Beneficiary Match',
        status: 'FAIL',
        field: 'bankAccountHolder',
        message: 'Bank account holder or legal entity name is missing.',
      });
      return { status: 'FAIL', checks };
    }
  
    const legalScore = computeNameSimilarity(holder, legal);
    const dbaScore = dba ? computeNameSimilarity(holder, dba) : 0;
    const bestScore = Math.max(legalScore, dbaScore);
    const matchedAgainst = dbaScore > legalScore ? 'DBA Name' : 'Legal Name';
  
    if (bestScore >= 0.85) {
      checks.push({
        id: 'bank_beneficiary_match',
        label: 'Bank Beneficiary Match',
        status: 'PASS',
        field: 'bankAccountHolder',
        message: `Bank holder "${holder}" matches ${matchedAgainst} (similarity: ${Math.round(bestScore * 100)}%).`,
        details: { bestScore, legalScore, dbaScore, matchedAgainst },
      });
    } else if (bestScore >= 0.5) {
      checks.push({
        id: 'bank_beneficiary_match',
        label: 'Bank Beneficiary Match',
        status: 'WARN',
        field: 'bankAccountHolder',
        message: `Partial name match (${Math.round(bestScore * 100)}%) between bank holder "${holder}" and "${legal}". Verify DBA or trade name authorization.`,
        details: { bestScore, legalScore, dbaScore, matchedAgainst },
      });
    } else {
      checks.push({
        id: 'bank_beneficiary_match',
        label: 'Bank Beneficiary Match',
        status: 'FAIL',
        field: 'bankAccountHolder',
        message: `Severe beneficiary mismatch (${Math.round(bestScore * 100)}% similarity): Bank holder "${holder}" does not match legal entity "${legal}". Possible unauthorized third-party payee.`,
        details: { bestScore, legalScore, dbaScore, isThirdPartyRisk: true },
      });
    }
  
    // Cross-check bank proof document text if provided
    if (submission.bankProofProvided && submission.bankProofText && submission.bankProofText.trim().length >= 30) {
      const docLower = submission.bankProofText.toLowerCase();
      const normHolder = normalizeEntityName(holder);
      const holderInDoc = normHolder && docLower.includes(normHolder);
      const last4InDoc = submission.accountNumberLast4
        ? docLower.includes(String(submission.accountNumberLast4).trim())
        : true;
  
      if (holderInDoc && last4InDoc) {
        checks.push({
          id: 'bank_doc_cross_check',
          label: 'Bank Letter Cross-Check',
          status: 'PASS',
          field: 'bankProofText',
          message: 'Bank proof document matches submitted account holder and account digits.',
        });
      } else {
        checks.push({
          id: 'bank_doc_cross_check',
          label: 'Bank Letter Cross-Check',
          status: 'WARN',
          field: 'bankProofText',
          message: 'Bank proof document details do not fully match the submitted account holder or last-4 account digits.',
          details: { holderInDoc, last4InDoc },
        });
      }
    }
  
    const hasFail = checks.some((c) => c.status === 'FAIL');
    const hasWarn = checks.some((c) => c.status === 'WARN');
    return { status: hasFail ? 'FAIL' : hasWarn ? 'WARN' : 'PASS', checks };
  }