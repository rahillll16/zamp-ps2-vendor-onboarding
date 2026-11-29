# Design Decisions & Operational Rationale — PS-2: Vendor Onboarding Engine

## Executive Summary
Vendor onboarding sits at the intersection of two competing operational pressures: **speed** (getting legitimate suppliers paid on time so projects don't stall) and **risk control** (preventing payment fraud, tax non-compliance, and audit failures).

Every design choice in this engine was made for a real Procurement or Accounts Payable (AP) team—prioritizing **explainability, zero false-sense-of-security automation, and structured auditability** over "black-box" AI.

---

## 1. Why a Hybrid Engine (Policy Rules First, AI Second)?
A common mistake in AI automation is asking a language model to do everything. In financial operations, that creates unnecessary risk:
* **Hard Compliance Checks Must Be 100% Predictable:** Checking whether a required field is present, whether a tax ID matches the declared country's legal format, or whether the bank beneficiary name matches the contracting entity should never be left to probabilistic guesswork. Deterministic policy rules guarantee identical, repeatable outcomes every time.
* **AI Is Reserved for Unstructured Judgment & Communication:** Real-world vendor packets contain messy bank letters, scanned tax certificates, and subtle entity relationships (like valid DBAs or parent-subsidiary structures). AI excels at reading unstructured documents, spotting cross-field contradictions, and drafting clear, human-sounding vendor follow-ups.
* **Built-In Resilience:** If an external AI service is unavailable, the engine degrades gracefully into its deterministic risk policy so operations never grind to a halt.

---

## 2. Why Three-Way Routing (`APPROVED` / `PENDING` / `REJECTED`)?
Binary pass/fail systems break down in real procurement workflows. Rejecting a legitimate vendor over a blurry scan wastes everyone's time, while approving an ambiguous submission creates fraud exposure.

* **`APPROVED` (Straight-Through Processing):** Clean, verified vendors shouldn't wait in a manual queue. When all fields, tax formats, beneficiary names, and supporting documents align, the engine immediately generates a structured ERP Vendor Master payload and a welcome confirmation.
* **`PENDING` (Targeted Clarification):** Fixable gaps—missing proofs, illegible scans, or unclear contracting entities—are paused rather than rejected, with an automated checklist sent back to the vendor.
* **`REJECTED` (Compliance Hold):** Severe, irreconcilable risk indicators immediately halt payout activation and document the exact policy breach.

---

## 3. Why We Chose These Specific Edge Cases
Rather than trivial validation errors, our edge cases reflect the three most costly failure modes in real vendor onboarding:

### Edge Case 1: Unrelated Third-Party Bank Beneficiary → `REJECTED`
* **The Operational Risk:** Paying a bank account held by an unrelated third party (with no legal authorization or parent-subsidiary proof) is the #1 indicator of **payment diversion and Business Email Compromise (BEC) fraud**.
* **The Design Choice:** Instead of sending a casual follow-up email, the system immediately halts payout activation (`REJECTED`) and flags a high-risk compliance block. High-risk payment diversion must be stopped at the gate.

### Edge Case 2: Country vs. Tax Jurisdiction Conflict → `PENDING`
* **The Operational Risk:** Global companies frequently confuse their contracting legal entities—for example, onboarding as a Delaware US entity while accidentally submitting an Indian GSTIN and Maharashtra tax certificate. Paying the wrong legal jurisdiction creates tax withholding liabilities and failed year-end audits.
* **The Design Choice:** Because this is usually an administrative mix-up rather than outright fraud, the engine routes it to `PENDING` and asks the vendor a surgical question: *confirm which legal entity is contracting and supply the matching jurisdiction's tax certificate (e.g., US W-9 / EIN).*

### Edge Case 3: Missing or Illegible Proof Documents → `PENDING` + Targeted Checklist
* **The Operational Risk:** When a vendor submits a clean form but forgets their bank letter or uploads a cut-off tax scan, manual AP teams waste days trading vague emails ("please resend your documents").
* **The Design Choice:** The engine avoids false rejection, pinpoints the exact two missing or unreadable items, and drafts a ready-to-send, empathetic checklist email so the vendor fixes everything in a single reply.

---

## 4. Why Human-in-the-Loop Overrides with an Audit Trail?
Automation should **empower** operations leads, not box them in.
* **Real-World Exceptions Happen:** An operations manager may receive a signed DBA authorization letter over a verified call or confirm a subsidiary relationship offline.
* **Governance Without Friction:** Any decision (`APPROVED`, `PENDING`, or `REJECTED`) can be overridden directly in the UI, but the system preserves the original AI verdict alongside the **reviewer's name, timestamp, and written justification**. This replaces scattered email approvals with a clean, auditor-ready log.

---

## 5. Why Both a Live Stage View and an Operations Dashboard?
* **Live Run View Builds Trust:** Non-technical buyers won't trust a status badge without seeing *why* it was issued. Showing each stage (Completeness → Policy Rules → AI Risk Synthesis → Output Generation) makes every decision transparent and defensible.
* **Operations Dashboard Replaces the Inbox:** Procurement teams need visibility across dozens of vendors at once. Summary KPIs, status filters, search, and drill-down audit drawers turn onboarding from an inbox chore into a managed operational queue.

---

## 6. What We Would Build Next for Full Production
To take this engine from a working prototype to enterprise scale, the next three additions would be:
1. **Live Government & Banking Verification APIs:** Real-time TIN/EIN/GSTIN registry lookups and bank account ownership micro-verification.
2. **Sanctions & Watchlist Screening:** Automated OFAC, PEP, and adverse-media checks integrated into Stage 2.
3. **Direct ERP & Email Webhooks:** One-click push of approved payloads into NetSuite, SAP, or Coupa, plus automated outbound email tracking when vendors reply with updated documents.