import {
  buildOllamaHeaders,
  resolveOllamaHost,
  safeEdgeFetch,
} from '@/utils/server/ollamaHost';

export const config = {
  runtime: 'edge',
};

const handler = async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method Not Allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const { name, ollamaHost } = (await req.json()) as {
      name?: string;
      ollamaHost?: string;
    };

    if (!name || typeof name !== 'string' || !name.trim()) {
      return new Response(JSON.stringify({ error: 'Model name is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const host = resolveOllamaHost(req, ollamaHost);
    const response = await safeEdgeFetch(`${host}/api/pull`, {
      method: 'POST',
      headers: buildOllamaHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ name: name.trim(), stream: true }),
      signal: req.signal,
    });

    if (!response.ok || !response.body) {
      const detail = await response.text().catch(() => '');
      return new Response(
        JSON.stringify({
          error: 'Pull failed',
          message: detail || `Ollama returned HTTP ${response.status}`,
        }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    }

    return new Response(response.body, {
      status: 200,
      headers: {
        'Content-Type': 'application/x-ndjson; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
      },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: 'Pull error',
        message: error instanceof Error ? error.message : 'Unknown error',
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      },
    );
  }
};

export default handler;

