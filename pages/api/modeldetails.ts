import {
  buildOllamaHeaders,
  resolveOllamaHost,
  safeEdgeFetch,
} from '@/utils/server/ollamaHost';

export const config = {
  runtime: 'edge',
};

const handler = async (req: Request): Promise<Response> => {
  const host = resolveOllamaHost(req);

  try {
    const { name } = await req.json();

    if (typeof name !== 'string' || name.trim() === '') {
      return new Response(JSON.stringify({ error: 'Name parameter is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const response = await safeEdgeFetch(`${host}/api/show`, {
      method: 'POST',
      headers: buildOllamaHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ name }),
    });

    if (response.status !== 200) {
      const text = await response.text();
      console.error(`Ollama API returned ${response.status}: ${text}`);
      throw new Error(`Ollama API returned HTTP ${response.status}`);
    }

    const json = await response.json();
    return new Response(JSON.stringify(json), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Model details API error:', error);
    return new Response(
      JSON.stringify({
        error: 'Error fetching model details',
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
