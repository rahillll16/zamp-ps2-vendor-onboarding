# Zamp AI Solutions Analyst Case Study — PS-2: Vendor Onboarding Engine

An end-to-end, auditable **Vendor Onboarding Automation & Risk Triage Engine** built for **PS-2 (Operations)**. It ingests structured vendor submissions and real supporting documents (`.pdf` / `.txt`), runs a transparent 4-stage hybrid verification pipeline, and outputs an auditable **APPROVED**, **PENDING**, or **REJECTED** decision with ready-to-send downstream artifacts.

## Key Capabilities

* **4-Stage Hybrid Pipeline:**
  1. **Ingestion & Completeness:** Validates mandatory fields, contact email format, and document presence/readability.
  2. **Deterministic Policy Rules:** Country-specific Tax ID validation (India GSTIN/PAN, US EIN, UK/DE/EU VAT), cross-jurisdiction conflict detection, and normalized Levenshtein + Jaccard token similarity for bank beneficiary matching.
  3. **AI Risk & Credibility Synthesis:** Evaluates rule findings and unstructured document text using Gemini (`@google/genai`) or OpenAI (`openai`) with structured JSON output and an automatic deterministic fallback.
  4. **Action & Communication Generation:** Produces an **ERP Vendor Master JSON payload** (`APPROVED`), a **targeted vendor follow-up email** (`PENDING`), or a **compliance rejection notice** (`REJECTED`).
* **Live Document Parsing:** Upload real `.pdf` or `.txt` bank letters and tax certificates directly in the UI (`pdf-parse`).
* **Executive Operations UI:**
  * **Live Run Studio:** 1-click demo presets, Form/JSON editor toggle, live stage-by-stage execution trace, copyable emails, and Human-in-the-Loop overrides.
  * **Operations Dashboard:** Summary KPIs, status filters, search, persistent run history, and a drill-down audit drawer.

## Demo Scenarios Included

| Preset | Scenario | Expected Outcome |
| :--- | :--- | :--- |
| **01 · Happy Path** | Clean Indian SaaS vendor with valid GSTIN, matching bank holder, and consistent proofs | `APPROVED` + ERP clearance payload |
| **02 · Bank Mismatch** | Unrelated third-party bank account holder with no authorization letter | `REJECTED` (High Risk compliance hold) |
| **03 · Tax Jurisdiction Conflict** | US entity in Delaware submitting an Indian GSTIN and Maharashtra GST certificate | `PENDING` + targeted W-9/EIN clarification email |
| **04 · Missing / Illegible Docs** | Valid identity & EIN, but missing bank proof and illegible W-9 (supports live file upload fix) | `PENDING` + exact 2-item checklist email |

## Tech Stack

* **Backend:** Node.js (ESM), Express, `multer`, `pdf-parse`, `@google/genai` / `openai`
* **Frontend:** React, Vite, Tailwind CSS, Lucide Icons
* **Testing & Persistence:** Vitest + Supertest (9 suites, 32 unit/API tests), local JSON store (`backend/data/runs.json`)

## Quick Start (Local)

```bash
# 1. Copy environment variables (add GEMINI_API_KEY or OPENAI_API_KEY; blank uses deterministic fallback)
cp .env.example .env

# 2. Install root, backend, and frontend dependencies
npm run install:all

# 3. Run the test suite
npm test

# 4. Start backend (:4000) and frontend (:5173) in development mode
npm run dev
```

### Production Mode (Single Server)

```bash
npm run build
npm start
# App & API served together at http://localhost:4000
```

## Deploying to Render (No Docker)

1. Push the repository to GitHub (ensure `.env` is gitignored).
2. Create a new **Web Service** on Render connected to your repo:
   * **Build Command:** `npm --prefix backend install && npm --prefix frontend install --include=dev && npm run build`
   * **Start Command:** `npm start`
3. Add environment variables: `LLM_PROVIDER=gemini`, `GEMINI_API_KEY=<your-key>`, `GEMINI_MODEL=gemini-2.5-flash` (leave `PORT` and `NODE_ENV` unset).