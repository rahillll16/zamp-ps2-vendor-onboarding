import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_STORE_PATH = path.resolve(__dirname, '../../data/runs.json');

export function createRunsStore(filePath = DEFAULT_STORE_PATH) {
  function ensureFile() {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, '[]', 'utf-8');
    }
  }

  function readAll() {
    ensureFile();
    try {
      const raw = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writeAll(runs) {
    ensureFile();
    fs.writeFileSync(filePath, JSON.stringify(runs, null, 2), 'utf-8');
  }

  return {
    saveRun(run) {
      const runs = readAll();
      runs.unshift(run);
      writeAll(runs);
      return run;
    },

    getAllRuns({ status, search } = {}) {
      let runs = readAll();

      if (status && status !== 'ALL') {
        const target = status.toUpperCase();
        runs = runs.filter((r) => r.effectiveDecision === target);
      }

      if (search && search.trim()) {
        const q = search.trim().toLowerCase();
        runs = runs.filter(
          (r) =>
            r.runId?.toLowerCase().includes(q) ||
            r.submission?.legalName?.toLowerCase().includes(q) ||
            r.submission?.vendorId?.toLowerCase().includes(q) ||
            r.submission?.country?.toLowerCase().includes(q)
        );
      }

      return runs;
    },

    getRunById(runId) {
      return readAll().find((r) => r.runId === runId) || null;
    },

    updateHumanOverride(runId, { decision, reviewerName, note }) {
      const runs = readAll();
      const idx = runs.findIndex((r) => r.runId === runId);
      if (idx === -1) return null;

      const now = new Date().toISOString();
      const updated = {
        ...runs[idx],
        effectiveDecision: decision,
        updatedAt: now,
        humanOverride: {
          decision,
          reviewerName: reviewerName || 'Operations Reviewer',
          note: note || '',
          reviewedAt: now,
        },
      };

      runs[idx] = updated;
      writeAll(runs);
      return updated;
    },

    getSummaryStats() {
      const runs = readAll();
      return {
        total: runs.length,
        approved: runs.filter((r) => r.effectiveDecision === 'APPROVED').length,
        pending: runs.filter((r) => r.effectiveDecision === 'PENDING').length,
        rejected: runs.filter((r) => r.effectiveDecision === 'REJECTED').length,
      };
    },
  };
}

export const runsStore = createRunsStore();