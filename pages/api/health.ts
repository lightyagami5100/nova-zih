import { resolveOllamaHost } from '@/utils/server/ollamaHost';
import { OllamaHealth } from '@/types/ollama';

export const config = {
  runtime: 'edge',
};

const handler = async (req: Request): Promise<Response> => {
  const host = resolveOllamaHost(req);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  try {
    const [versionRes, psRes] = await Promise.all([
      fetch(`${host}/api/version`, { signal: controller.signal, redirect: 'error' }),
      fetch(`${host}/api/ps`, { signal: controller.signal, redirect: 'error' }).catch(() => null),
    ]);

    clearTimeout(timer);

    if (!versionRes.ok) {
      const payload: OllamaHealth = {
        ok: false,
        host,
        runningModels: [],
        error: `Ollama responded with HTTP ${versionRes.status}`,
      };
      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const versionJson = await versionRes.json();
    let runningModels: OllamaHealth['runningModels'] = [];

    if (psRes && psRes.ok) {
      try {
        const psJson = await psRes.json();
        runningModels = (psJson?.models || []).map((m: any) => ({
          name: m.name,
          sizeVram: m.size_vram,
          size: m.size,
          expiresAt: m.expires_at,
        }));
      } catch {
        // ignore ps parse issues
      }
    }

    const payload: OllamaHealth = {
      ok: true,
      version: versionJson?.version,
      host,
      runningModels,
    };

    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    clearTimeout(timer);
    const payload: OllamaHealth = {
      ok: false,
      host,
      runningModels: [],
      error:
        error instanceof Error
          ? error.message
          : `Could not reach Ollama at ${host}`,
    };
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};

export default handler;

