import { buildOllamaHeaders, resolveOllamaHost } from '@/utils/server/ollamaHost';
import { OllamaModel } from '@/types/ollama';

export const config = {
  runtime: 'edge',
};

const VISION_PATTERNS = [
  'llava',
  'vision',
  'gemma3',
  'qwen2.5vl',
  'qwen2-vl',
  'qwen3-vl',
  'bakllava',
  'moondream',
  'minicpm-v',
  'pixtral',
  'granite3.2-vision',
];

const REASONING_PATTERNS = [
  'deepseek-r1',
  'qwq',
  'qwen3',
  'r1',
  'thinking',
  'cogito',
];

function matchesPattern(name: string, families: string[] | null | undefined, patterns: string[]): boolean {
  const haystack = [name, ...(families || [])].join(' ').toLowerCase();
  return patterns.some((p) => haystack.includes(p));
}

const handler = async (req: Request): Promise<Response> => {
  const host = resolveOllamaHost(req);

  try {
    const [tagsResponse, psResponse] = await Promise.all([
      fetch(`${host}/api/tags`, {
        headers: buildOllamaHeaders({ 'Content-Type': 'application/json' }),
        redirect: 'error',
      }),
      fetch(`${host}/api/ps`, {
        headers: buildOllamaHeaders({ 'Content-Type': 'application/json' }),
        redirect: 'error',
      }).catch(() => null),
    ]);

    if (tagsResponse.status === 401) {
      return new Response(tagsResponse.body, {
        status: 500,
        headers: tagsResponse.headers,
      });
    } else if (tagsResponse.status !== 200) {
      const errText = await tagsResponse.text();
      console.error(`Ollama API returned ${tagsResponse.status}: ${errText}`);
      throw new Error(`Ollama API returned HTTP ${tagsResponse.status}`);
    }

    const json = await tagsResponse.json();
    const runningSet = new Set<string>();

    if (psResponse && psResponse.ok) {
      try {
        const psJson = await psResponse.json();
        for (const rm of psJson?.models || []) {
          if (rm?.name) runningSet.add(rm.name);
        }
      } catch {
        // Ignore non-fatal ps parse errors
      }
    }

    const models: OllamaModel[] = (json?.models || [])
      .map((model: any) => {
        const name = model.name;
        if (!name) return null;
        const families = model.details?.families ?? null;
        return {
          id: name,
          name,
          modified_at: model.modified_at,
          size: model.size || 0,
          digest: model.digest,
          details: model.details,
          isRunning: runningSet.has(name),
          supportsVision: matchesPattern(name, families, VISION_PATTERNS),
          supportsReasoning: matchesPattern(name, families, REASONING_PATTERNS),
        } as OllamaModel;
      })
      .filter(Boolean);

    return new Response(JSON.stringify(models), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Models API error:', error);

    if (error instanceof TypeError && error.message.includes('fetch')) {
      return new Response(
        JSON.stringify({
          error: 'Connection Error',
          message: `Could not connect to Ollama at ${host}`,
          suggestion: 'Start Ollama ("ollama serve") or configure the host URL in Settings.',
        }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    }

    return new Response(
      JSON.stringify({
        error: 'Error fetching models',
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
