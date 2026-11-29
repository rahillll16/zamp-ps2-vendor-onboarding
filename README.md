# Vendor Onboarding Engine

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

## Deploying to Render

1. Push the repository to GitHub (ensure `.env` is gitignored).
2. Create a new **Web Service** on Render connected to your repo:
   * **Build Command:** `npm --prefix backend install && npm --prefix frontend install --include=dev && npm run build`
   * **Start Command:** `npm start`
3. Add environment variables: `LLM_PROVIDER=gemini`, `GEMINI_API_KEY=<your-key>`, `GEMINI_MODEL=gemini-2.5-flash` (leave `PORT` and `NODE_ENV` unset).

## Low-Level Design (LLD)

### 1. Component & Module Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend (React + Vite + Tailwind)"]
        UI_Preset["PresetBar.jsx<br/>1-Click Demo Scenarios"]
        UI_Editor["SubmissionEditor.jsx<br/>Form / JSON + PDF/TXT Upload"]
        UI_Live["LivePipelineView.jsx<br/>Stages 1-4 Execution Trace"]
        UI_Decision["DecisionOutputPanel.jsx<br/>Output Artifact + Human Override"]
        UI_Dash["OperationsDashboard.jsx<br/>KPIs, Filters & Audit Drawer"]
        API_Client["api/client.js<br/>Typed Fetch Client"]
    end

    subgraph Server["Backend (Node.js + Express — Single-Server)"]
        Express["index.js<br/>Serves /api/* + frontend/dist"]
        Routes["routes/runsRoutes.js<br/>GET /presets | POST /runs<br/>POST /runs/upload | GET/PATCH /runs/:id"]
        Parser["services/docParser.js<br/>pdf-parse + UTF-8 Extractor"]
        Orchestrator["services/pipelineOrchestrator.js<br/>4-Stage Runner + Latency Tracker"]

        subgraph Stage1["Stage 1: Ingestion & Completeness"]
            R_Comp["rules/completeness.js<br/>Required Fields, Email & Doc Readability"]
        end

        subgraph Stage2["Stage 2: Deterministic Rules"]
            R_Tax["rules/taxFormat.js<br/>IN / US / GB / DE / EU Regex<br/>+ Cross-Jurisdiction Conflict"]
            R_Bank["rules/bankMatch.js<br/>Normalized Levenshtein + Jaccard<br/>+ Bank Letter Cross-Check"]
        end

        subgraph Stage3["Stage 3: AI Risk Synthesis"]
            S_LLM["services/llmAnalyst.js<br/>Strict JSON Schema Validation"]
            Ext_LLM["Gemini / OpenAI API"]
            Fallback["Deterministic Fallback Engine"]
        end

        subgraph Stage4["Stage 4: Action & Comms"]
            S_Draft["services/followUpDrafter.js<br/>ERP Payload / Follow-Up Email / Rejection Notice"]
        end

        Store["store/runsStore.js<br/>Save, Filter, Stats & Overrides"]
    end

    subgraph Persistence["Local Data & Fixtures"]
        DB[("data/runs.json<br/>Persisted Audit Traces")]
        Fixtures[("fixtures/*.json<br/>4 Demo Scenarios")]
    end

    UI_Preset & UI_Editor & UI_Decision & UI_Dash --> API_Client
    API_Client --> Express --> Routes
    Routes -->|Load Presets| Fixtures
    Routes -->|File Buffer| Parser
    Routes -->|Vendor Submission| Orchestrator

    Orchestrator --> R_Comp
    R_Comp --> R_Tax & R_Bank
    R_Tax & R_Bank --> S_LLM
    S_LLM -->|API Key Present| Ext_LLM
    S_LLM -->|Offline / Invalid JSON| Fallback
    Ext_LLM & Fallback --> S_Draft
    S_Draft --> Orchestrator

    Orchestrator -->|Save Run Trace| Store
    Routes -->|Query / Override| Store
    Store <--> DB
    Routes -.->|JSON Response| UI_Live & UI_Decision
```

---

### 2. End-to-End Execution Sequence (`POST /api/runs`)

```mermaid
sequenceDiagram
    autonumber
    actor Ops as Operations User
    participant UI as Live Run Studio (React)
    participant API as runsRoutes.js (Express)
    participant Orch as pipelineOrchestrator.js
    participant Rules as Stage 1 & 2 Rules
    participant LLM as llmAnalyst.js
    participant Draft as followUpDrafter.js
    participant Store as runsStore.js (runs.json)

    Ops->>UI: Load preset / edit fields / upload PDF
    opt Document Attached
        UI->>API: POST /api/runs/upload (multipart file)
        API-->>UI: Extracted document text
    end

    Ops->>UI: Click "Run Onboarding Pipeline"
    UI->>API: POST /api/runs (VendorSubmission JSON)
    API->>Orch: runOnboardingPipeline(submission)

    Orch->>Rules: Stage 1: evaluateCompleteness()
    Rules-->>Orch: PASS / WARN / FAIL + checks

    Orch->>Rules: Stage 2: evaluateTaxFormat() & evaluateBankMatch()
    Rules-->>Orch: PASS / WARN / FAIL + similarity & jurisdiction checks

    Orch->>LLM: Stage 3: analyzeVendorRisk(submission, s1, s2)
    alt Live API Key Configured
        LLM-->>Orch: Structured JSON (riskScore, decision, reasoning)
    else Offline or Schema Error
        LLM-->>Orch: Deterministic fallback verdict
    end

    Orch->>Draft: Stage 4: draftDecisionArtifact(decision)
    Draft-->>Orch: ERP Clearance / Follow-Up Email / Rejection Notice

    Orch-->>API: Full OnboardingRun object (runId, stages, timings)
    API->>Store: saveRun(run)
    Store-->>API: Persisted to runs.json
    API-->>UI: 201 Created (OnboardingRun)
    UI-->>Ops: Progressive 4-stage trace + copyable output

    opt Human-in-the-Loop Override
        Ops->>UI: Submit Override + Audit Note
        UI->>API: PATCH /api/runs/:id
        API->>Store: updateHumanOverride()
        Store-->>UI: Updated effectiveDecision & audit trail
    end
```
