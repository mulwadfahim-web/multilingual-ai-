import type { Handler } from '@netlify/functions';
import { getHealthStatus } from '../../lib/polyglotServer';

const SECURITY_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
};

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'GET') {
    return {
      statusCode: 405,
      headers: {
        ...SECURITY_HEADERS,
        Allow: 'GET',
      },
      body: JSON.stringify({ error: 'Method not allowed. Use GET.' }),
    };
  }

  const result = getHealthStatus();
  return {
    statusCode: result.status,
    headers: SECURITY_HEADERS,
    body: JSON.stringify(result.body),
  };
};
