import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getHealthStatus } from '../lib/polyglotServer';

export default function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed. Use GET.' });
  }

  const result = getHealthStatus();
  return res.status(result.status).json(result.body);
}
