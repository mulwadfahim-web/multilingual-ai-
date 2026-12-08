import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handlePolyglotChat, streamPolyglotChat } from '../lib/polyglotServer';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');

  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  let payload: unknown = req.body;
  if (typeof payload === 'string') {
    try {
      payload = JSON.parse(payload);
    } catch {
      return res.status(400).json({ error: 'Invalid JSON request body.' });
    }
  }

  const wantsStream =
    Boolean(payload && typeof payload === 'object' && (payload as Record<string, unknown>).stream === true) ||
    String(req.headers.accept || '').includes('text/event-stream');

  if (wantsStream) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    await streamPolyglotChat(payload, (event) => {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    });
    return res.end();
  }

  const result = await handlePolyglotChat(payload);
  return res.status(result.status).json(result.body);
}
