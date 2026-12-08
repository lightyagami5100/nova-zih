import { buildOllamaHeaders, resolveOllamaHost } from '@/utils/server/ollamaHost';
import { OllamaHealth } from '@/types/ollama';

export const config = {
  runtime: 'edge',
};

const handler = async (req: Request): Promise<Response> => {
  const host = resolveOllamaHost(req);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  try {
    const authHeaders = buildOllamaHeaders();
    const [versionRes, psRes] = await Promise.all([
      fetch(`${host}/api/version`, {
        headers: authHeaders,
        signal: controller.signal,
        redirect: 'error',
      }).catch(() => null),
      fetch(`${host}/api/ps`, {
        headers: authHeaders,
        signal: controller.signal,
        redirect: 'error',
      }).catch(() => null),
    ]);

    let ok = Boolean(versionRes && versionRes.ok);
    let version: string | undefined;

    if (versionRes && versionRes.ok) {
      try {
        const versionJson = await versionRes.json();
        version = versionJson?.version;
      } catch {
        // ignore version parse issues
      }
    } else {
      // Cloud Ollama endpoints (e.g. https://ollama.com) may not serve /api/version; fall back to /api/tags
      const tagsRes = await fetch(`${host}/api/tags`, {
        headers: authHeaders,
        signal: controller.signal,
        redirect: 'error',
      }).catch(() => null);
      if (tagsRes && tagsRes.ok) {
        ok = true;
        version = 'Cloud';
      } else {
        clearTimeout(timer);
        const statusCode = tagsRes?.status ?? versionRes?.status;
        const payload: OllamaHealth = {
          ok: false,
          host,
          runningModels: [],
          error: statusCode
            ? `Ollama responded with HTTP ${statusCode}`
            : 'Unable to reach Ollama endpoint',
        };
        return new Response(JSON.stringify(payload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    }

    clearTimeout(timer);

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
      ok,
      version,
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

