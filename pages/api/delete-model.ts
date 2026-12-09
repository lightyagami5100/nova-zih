import {
  buildOllamaHeaders,
  resolveOllamaHost,
  safeEdgeFetch,
} from '@/utils/server/ollamaHost';

export const config = {
  runtime: 'edge',
};

const handler = async (req: Request): Promise<Response> => {
  if (req.method !== 'POST' && req.method !== 'DELETE') {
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
    const response = await safeEdgeFetch(`${host}/api/delete`, {
      method: 'DELETE',
      headers: buildOllamaHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ name: name.trim() }),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      return new Response(
        JSON.stringify({
          error: 'Delete failed',
          message: text || `Ollama returned HTTP ${response.status}`,
        }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    }

    return new Response(JSON.stringify({ ok: true, name: name.trim() }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: 'Delete error',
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

