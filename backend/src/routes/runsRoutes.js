import express from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { runOnboardingPipeline } from '../services/pipelineOrchestrator.js';
import { extractTextFromBuffer } from '../services/docParser.js';
import { runsStore as defaultStore } from '../store/runsStore.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.resolve(__dirname, '../../fixtures');
const VALID_OVERRIDES = new Set(['APPROVED', 'PENDING', 'REJECTED']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max
});

export function createRunsRouter(store = defaultStore, pipelineOptions = {}) {
  const router = express.Router();

  // GET /api/presets — Loads demo fixture JSON files from backend/fixtures
  router.get('/presets', (_req, res) => {
    try {
      if (!fs.existsSync(FIXTURES_DIR)) return res.json({ presets: [] });
      const files = fs
        .readdirSync(FIXTURES_DIR)
        .filter((f) => f.endsWith('.json'))
        .sort();

      const presets = files.map((filename) => {
        const raw = JSON.parse(
          fs.readFileSync(path.join(FIXTURES_DIR, filename), 'utf-8')
        );
        return {
          id: filename.replace('.json', ''),
          label: raw._presetLabel || filename.replace('.json', ''),
          description: raw._presetDescription || '',
          payload: raw.payload || raw,
        };
      });

      return res.json({ presets });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  // POST /api/runs — Execute onboarding pipeline & persist run
  router.post('/runs', async (req, res) => {
    try {
      const submission = req.body;
      if (!submission || typeof submission !== 'object' || Array.isArray(submission)) {
        return res.status(400).json({ error: 'Invalid vendor submission payload.' });
      }

      const run = await runOnboardingPipeline(submission, pipelineOptions);
      store.saveRun(run);
      return res.status(201).json(run);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  // POST /api/runs/upload — Extract text from uploaded PDF/TXT document
  router.post('/runs/upload', upload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No document file uploaded.' });
      }
      const extracted = await extractTextFromBuffer(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype
      );
      return res.json({
        filename: req.file.originalname,
        ...extracted,
      });
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
  });

  // GET /api/runs — List persisted runs with optional status/search filters + KPI stats
  router.get('/runs', (req, res) => {
    const { status, search } = req.query;
    const runs = store.getAllRuns({ status, search });
    const stats = store.getSummaryStats();
    return res.json({ stats, runs });
  });

  // GET /api/runs/:id — Retrieve single run audit trace
  router.get('/runs/:id', (req, res) => {
    const run = store.getRunById(req.params.id);
    if (!run) {
      return res.status(404).json({ error: `Run "${req.params.id}" not found.` });
    }
    return res.json(run);
  });

  // PATCH /api/runs/:id — Apply human-in-the-loop override & audit note
  router.patch('/runs/:id', (req, res) => {
    const { decision, reviewerName, note } = req.body || {};
    if (!VALID_OVERRIDES.has(decision)) {
      return res.status(400).json({
        error: 'Decision must be one of APPROVED, PENDING, or REJECTED.',
      });
    }

    const updated = store.updateHumanOverride(req.params.id, {
      decision,
      reviewerName,
      note,
    });

    if (!updated) {
      return res.status(404).json({ error: `Run "${req.params.id}" not found.` });
    }

    return res.json(updated);
  });

  return router;
}