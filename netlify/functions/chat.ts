import { handlePolyglotChat, streamPolyglotChat } from '../../lib/polyglotServer';

const BASE_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-cache, no-store, must-revalidate',
};

export default async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: { ...BASE_HEADERS, Allow: 'POST, OPTIONS' },
    });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed. Use POST.' }), {
      status: 405,
      headers: {
        ...BASE_HEADERS,
        'Content-Type': 'application/json; charset=utf-8',
        Allow: 'POST, OPTIONS',
      },
    });
  }

  let payload: unknown = null;
  try {
    payload = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON request body.' }), {
      status: 400,
      headers: { ...BASE_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  const wantsStream =
    Boolean(payload && typeof payload === 'object' && (payload as Record<string, unknown>).stream === true) ||
    (req.headers.get('accept') || '').includes('text/event-stream');

  if (wantsStream) {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        await streamPolyglotChat(payload, (event) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        });
        controller.close();
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        ...BASE_HEADERS,
        'Content-Type': 'text/event-stream; charset=utf-8',
      },
    });
  }

  const result = await handlePolyglotChat(payload);
  return new Response(JSON.stringify(result.body), {
    status: result.status,
    headers: { ...BASE_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
  });
}
