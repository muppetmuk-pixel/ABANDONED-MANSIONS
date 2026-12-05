import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { fetchNoticeDetail, isValidNoticeId, scrapeNZGazette } from './server/gazetteScraper.ts';
import { generateLocationDossier, runInvestigatorChat } from './server/geminiService.ts';
import type { PropertyRecord } from './src/types/osint.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'ABANDONED MANSIONS', source: 'https://gazette.govt.nz/' });
  });

  // Live NZ Gazette scraping endpoint
  app.post('/api/scrape', async (req, res) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const rawCategory = typeof body.category === 'string' ? body.category : 'all';
      const category = (['all', 'mortgagee', 'abandoned', 'unclaimed'].includes(rawCategory)
        ? rawCategory
        : 'all') as 'all' | 'mortgagee' | 'abandoned' | 'unclaimed';
      const keyword = typeof body.keyword === 'string' ? body.keyword.trim().slice(0, 120) : '';
      const rawYear = typeof body.year === 'string' ? body.year.trim() : '2026';
      const year = rawYear === 'all' || /^\d{4}$/.test(rawYear) ? rawYear : '2026';
      const limit = typeof body.limit === 'number' && Number.isFinite(body.limit) ? Math.min(Math.max(body.limit, 3), 18) : 12;

      const result = await scrapeNZGazette({ category, keyword, year, limit });
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to scrape NZ Gazette.';
      res.status(502).json({ error: message });
    }
  });

  // Fetch single full notice from gazette.govt.nz
  app.get('/api/notice/:id', async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      if (!isValidNoticeId(id)) {
        res.status(400).json({ error: 'Invalid NZ Gazette notice identifier.' });
        return;
      }
      const detail = await fetchNoticeDetail(id);
      res.json(detail);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load notice.';
      res.status(502).json({ error: message });
    }
  });

  // Maltego Transform: Pivot search by entity (mortgagee, solicitor, suburb, or title)
  app.post('/api/transform', async (req, res) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const query = typeof body.query === 'string' ? body.query.trim().slice(0, 120) : '';
      const year = typeof body.year === 'string' && (body.year === 'all' || /^\d{4}$/.test(body.year)) ? body.year : 'all';
      if (!query || query.length < 2) {
        res.status(400).json({ error: 'Transform query must be at least 2 characters.' });
        return;
      }
      const result = await scrapeNZGazette({
        category: 'all',
        keyword: query,
        year,
        limit: 8,
      });
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Transform execution failed.';
      res.status(502).json({ error: message });
    }
  });

  // Deep Location Intelligence Dossier via Gemini + Search Grounding
  app.post('/api/enrich-location', async (req, res) => {
    try {
      const body = (req.body || {}) as { record?: PropertyRecord };
      if (!body.record || !body.record.noticeNumber || !body.record.address) {
        res.status(400).json({ error: 'A valid scraped property record is required.' });
        return;
      }
      const dossier = await generateLocationDossier(body.record);
      res.json({ dossier });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Location enrichment failed.';
      res.status(500).json({ error: message });
    }
  });

  // Investigator Chatbot with live Maltego graph actions
  app.post('/api/chat', async (req, res) => {
    try {
      const body = (req.body || {}) as {
        message?: string;
        history?: Array<{ role: 'user' | 'assistant'; content: string }>;
        records?: PropertyRecord[];
        selectedNodeLabel?: string;
        selectedPropertyId?: string;
      };

      const message = typeof body.message === 'string' ? body.message.trim().slice(0, 1500) : '';
      if (!message) {
        res.status(400).json({ error: 'Chat message cannot be empty.' });
        return;
      }

      const history = Array.isArray(body.history)
        ? body.history
            .filter(
              (h): h is { role: 'user' | 'assistant'; content: string } =>
                (h.role === 'user' || h.role === 'assistant') && typeof h.content === 'string'
            )
            .slice(-10)
        : [];

      const records = Array.isArray(body.records) ? body.records.slice(0, 25) : [];

      const result = await runInvestigatorChat({
        message,
        history,
        records,
        selectedNodeLabel: typeof body.selectedNodeLabel === 'string' ? body.selectedNodeLabel : undefined,
        selectedPropertyId: typeof body.selectedPropertyId === 'string' ? body.selectedPropertyId : undefined,
      });

      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Investigator chat request failed.';
      res.status(500).json({ error: message });
    }
  });

  // Mount Vite in dev or static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ABANDONED MANSIONS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup error:', err);
  process.exit(1);
});
