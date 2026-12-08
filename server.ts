import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  getHealthStatus,
  handlePolyglotChat,
  handlePolyglotTts,
  streamPolyglotChat,
  streamPolyglotTts,
} from './lib/polyglotServer';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function startDevServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '1mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  app.get(['/api/health', '/.netlify/functions/health'], (_req, res) => {
    const result = getHealthStatus();
    res.status(result.status).json(result.body);
  });

  app.post(['/api/chat', '/.netlify/functions/chat'], async (req, res) => {
    const wantsStream =
      Boolean(req.body && typeof req.body === 'object' && req.body.stream === true) ||
      String(req.headers.accept || '').includes('text/event-stream');

    if (wantsStream) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders();

      await streamPolyglotChat(req.body, (event) => {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      });
      res.end();
      return;
    }

    const result = await handlePolyglotChat(req.body);
    res.status(result.status).json(result.body);
  });

  app.post(['/api/tts', '/.netlify/functions/tts'], async (req, res) => {
    const wantsStream =
      Boolean(req.body && typeof req.body === 'object' && req.body.stream === true) ||
      String(req.headers.accept || '').includes('text/event-stream');

    if (wantsStream) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders();

      await streamPolyglotTts(req.body, (event) => {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      });
      res.end();
      return;
    }

    const result = await handlePolyglotTts(req.body);
    res.status(result.status).json(result.body);
  });

  const vite = await createViteServer({
    root: __dirname,
    server: {
      middlewareMode: true,
    },
    appType: 'spa',
  });

  app.use(vite.middlewares);

  app.listen(port, '0.0.0.0', () => {
    console.log(`DOOM AI dev server running at http://localhost:${port}`);
  });
}

startDevServer().catch((err) => {
  console.error('Failed to start DOOM AI dev server:', err);
  process.exit(1);
});
