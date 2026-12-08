import { ChatApiMessage, GenerationOptions } from '@/types/chat';
import { OllamaHealth, OllamaModel, OllamaModelDetail } from '@/types/ollama';
import { parseNdjsonLines } from '@/utils/server/ndjson';
import type { PullProgressEvent } from '@/services/useApiService';

export const DEFAULT_BROWSER_OLLAMA_HOST = 'http://127.0.0.1:11434';

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

const VISION_PATTERNS = [
  'llava',
  'vision',
  'bakllava',
  'moondream',
  'minicpm-v',
  'llama3.2-vision',
  'gemma3',
  'qwen2.5vl',
  'qwen3-vl',
];

const REASONING_PATTERNS = [
  'deepseek-r1',
  'qwq',
  'qwen3',
  'gpt-oss',
  'openthinker',
  'marco-o1',
  'r1',
];

/**
 * Validates that a browser-direct Ollama target is strictly local loopback
 * so user credentials or messages are never sent directly from the browser to remote hosts.
 */
export function normalizeBrowserLocalHost(raw?: string): string {
  const candidate = (raw || '').trim();
  if (!candidate) return DEFAULT_BROWSER_OLLAMA_HOST;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:') return DEFAULT_BROWSER_OLLAMA_HOST;
    if (parsed.username || parsed.password) return DEFAULT_BROWSER_OLLAMA_HOST;
    if (!LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase())) {
      return DEFAULT_BROWSER_OLLAMA_HOST;
    }
    return parsed.origin;
  } catch {
    return DEFAULT_BROWSER_OLLAMA_HOST;
  }
}

function enrichOllamaModels(modelsRaw: any[], runningSet: Set<string>): OllamaModel[] {
  return modelsRaw.map((m: any) => {
    const lowerName = String(m.name || '').toLowerCase();
    const families: string[] = Array.isArray(m.details?.families)
      ? m.details.families.map((f: string) => f.toLowerCase())
      : [];

    const supportsVision =
      VISION_PATTERNS.some((p) => lowerName.includes(p)) ||
      families.some((f) => f.includes('clip') || f.includes('vision'));

    const supportsReasoning = REASONING_PATTERNS.some((p) =>
      lowerName.includes(p),
    );

    return {
      id: m.name,
      name: m.name,
      model: m.model || m.name,
      modified_at: m.modified_at,
      size: m.size,
      digest: m.digest,
      details: m.details,
      supportsVision,
      supportsReasoning,
      isRunning: runningSet.has(m.name),
    };
  });
}

export async function getBrowserOllamaHealth(rawHost?: string): Promise<OllamaHealth> {
  const host = normalizeBrowserLocalHost(rawHost);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);

  try {
    const [versionRes, psRes] = await Promise.all([
      fetch(`${host}/api/version`, { signal: controller.signal }),
      fetch(`${host}/api/ps`, { signal: controller.signal }).catch(() => null),
    ]);
    clearTimeout(timer);

    if (!versionRes.ok) {
      return {
        ok: false,
        host,
        runningModels: [],
        error: `Local Ollama returned HTTP ${versionRes.status}`,
      };
    }

    const versionJson = await versionRes.json().catch(() => ({}));
    let runningModels: OllamaHealth['runningModels'] = [];
    if (psRes && psRes.ok) {
      const psJson = await psRes.json().catch(() => ({}));
      runningModels = (psJson?.models || []).map((m: any) => ({
        name: m.name,
        sizeVram: m.size_vram,
        size: m.size,
        expiresAt: m.expires_at,
      }));
    }

    return {
      ok: true,
      version: versionJson?.version || 'Local',
      host,
      runningModels,
    };
  } catch (e: any) {
    clearTimeout(timer);
    return {
      ok: false,
      host,
      runningModels: [],
      error:
        e?.name === 'AbortError'
          ? 'Timed out reaching local Ollama'
          : 'Blocked by CORS or Ollama not running. Start with OLLAMA_ORIGINS="*" ollama serve',
    };
  }
}

export async function getBrowserOllamaModels(rawHost?: string): Promise<OllamaModel[]> {
  const host = normalizeBrowserLocalHost(rawHost);
  const [tagsRes, psRes] = await Promise.all([
    fetch(`${host}/api/tags`),
    fetch(`${host}/api/ps`).catch(() => null),
  ]);

  if (!tagsRes.ok) {
    throw new Error(`Local Ollama /api/tags failed with HTTP ${tagsRes.status}`);
  }

  const tagsJson = await tagsRes.json();
  const runningSet = new Set<string>();
  if (psRes && psRes.ok) {
    const psJson = await psRes.json().catch(() => ({}));
    for (const r of psJson?.models || []) {
      if (r?.name) runningSet.add(r.name);
    }
  }

  return enrichOllamaModels(tagsJson?.models || [], runningSet);
}

export async function getBrowserOllamaModelDetails(
  name: string,
  rawHost?: string,
): Promise<OllamaModelDetail> {
  const host = normalizeBrowserLocalHost(rawHost);
  const res = await fetch(`${host}/api/show`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  if (!res.ok) {
    throw new Error(`Local Ollama /api/show failed with HTTP ${res.status}`);
  }
  return res.json();
}

export async function deleteBrowserOllamaModel(
  name: string,
  rawHost?: string,
): Promise<{ ok: boolean; name: string }> {
  const host = normalizeBrowserLocalHost(rawHost);
  const res = await fetch(`${host}/api/delete`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  if (!res.ok) {
    throw new Error(`Local Ollama /api/delete failed with HTTP ${res.status}`);
  }
  return { ok: true, name };
}

export async function pullBrowserOllamaModel(
  name: string,
  onProgress: (ev: PullProgressEvent) => void,
  signal?: AbortSignal,
  rawHost?: string,
): Promise<void> {
  const host = normalizeBrowserLocalHost(rawHost);
  const res = await fetch(`${host}/api/pull`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: name.trim(), stream: true }),
    signal,
  });

  if (!res.ok || !res.body) {
    throw new Error(`Failed to pull local model (HTTP ${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    const decoded = decoder.decode(value, { stream: true });
    const { items, rest } = parseNdjsonLines(buffer, decoded);
    buffer = rest;
    for (const item of items) {
      if (item.error) throw new Error(item.error);
      onProgress(item);
    }
  }

  const tail = decoder.decode();
  const { items } = parseNdjsonLines(buffer, tail + '\n');
  for (const item of items) {
    if (item.error) throw new Error(item.error);
    onProgress(item);
  }
}

export async function streamBrowserOllamaChat(params: {
  host?: string;
  model: string;
  system: string;
  messages: ChatApiMessage[];
  options?: GenerationOptions;
  signal?: AbortSignal;
}): Promise<Response> {
  const host = normalizeBrowserLocalHost(params.host);
  const chatMessages: ChatApiMessage[] = [
    ...(params.system.trim()
      ? [{ role: 'system' as const, content: params.system.trim() }]
      : []),
    ...params.messages,
  ];

  const sanitizedOptions: Record<string, number> = {};
  if (params.options?.temperature != null) sanitizedOptions.temperature = params.options.temperature;
  if (params.options?.top_p != null) sanitizedOptions.top_p = params.options.top_p;
  if (params.options?.top_k != null) sanitizedOptions.top_k = params.options.top_k;
  if (params.options?.repeat_penalty != null) sanitizedOptions.repeat_penalty = params.options.repeat_penalty;
  if (params.options?.num_ctx != null) sanitizedOptions.num_ctx = params.options.num_ctx;
  if (params.options?.num_predict != null) sanitizedOptions.num_predict = params.options.num_predict;
  if (params.options?.seed != null && !Number.isNaN(params.options.seed)) {
    sanitizedOptions.seed = params.options.seed;
  }

  const res = await fetch(`${host}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: params.model,
      messages: chatMessages,
      stream: true,
      options: sanitizedOptions,
    }),
    signal: params.signal,
  });

  if (!res.ok || !res.body) {
    const errText = await res.text().catch(() => '');
    return new Response(
      JSON.stringify({
        error: 'Local Ollama request failed',
        message: errText || `Local Ollama returned HTTP ${res.status}`,
        suggestion:
          'Ensure Ollama is running on this device with OLLAMA_ORIGINS="*" ollama serve',
      }),
      { status: res.status || 502, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const upstreamReader = res.body.getReader();

  const stream = new ReadableStream<Uint8Array>({
    async start(streamController) {
      let buffer = '';
      const emit = (payload: Record<string, unknown>) => {
        streamController.enqueue(encoder.encode(JSON.stringify(payload) + '\n'));
      };
      const processItems = (items: any[]) => {
        for (const parsed of items) {
          if (parsed?.error) throw new Error(String(parsed.error));
          if (typeof parsed?.message?.thinking === 'string' && parsed.message.thinking) {
            emit({ type: 'thinking', content: parsed.message.thinking });
          }
          const content = parsed?.message?.content ?? parsed?.response;
          if (typeof content === 'string' && content) {
            emit({ type: 'token', content });
          }
          if (parsed?.done === true) {
            const evalCount = typeof parsed.eval_count === 'number' ? parsed.eval_count : undefined;
            const promptTokens =
              typeof parsed.prompt_eval_count === 'number' ? parsed.prompt_eval_count : undefined;
            const evalDurationNs =
              typeof parsed.eval_duration === 'number' ? parsed.eval_duration : undefined;
            const totalDurationNs =
              typeof parsed.total_duration === 'number' ? parsed.total_duration : undefined;
            const tokensPerSec =
              evalCount && evalDurationNs && evalDurationNs > 0
                ? Math.round((evalCount / (evalDurationNs / 1e9)) * 10) / 10
                : undefined;
            const durationMs =
              totalDurationNs && totalDurationNs > 0
                ? Math.round(totalDurationNs / 1e6)
                : undefined;
            emit({ type: 'meta', evalCount, promptTokens, tokensPerSec, durationMs });
          }
        }
      };

      try {
        while (true) {
          const { value, done } = await upstreamReader.read();
          if (done) break;
          const decoded = decoder.decode(value, { stream: true });
          const { items, rest } = parseNdjsonLines(buffer, decoded);
          buffer = rest;
          processItems(items);
        }
        const tail = decoder.decode();
        const { items } = parseNdjsonLines(buffer, tail + '\n');
        processItems(items);
        streamController.close();
      } catch (err: any) {
        if (err?.name === 'AbortError') streamController.close();
        else streamController.error(err);
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8' },
  });
}

