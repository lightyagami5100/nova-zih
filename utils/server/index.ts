import { ChatApiMessage, GenerationOptions } from '@/types/chat';
import { API_TIMEOUT_DURATION } from '../app/const';
import { parseNdjsonLines } from './ndjson';
import { buildOllamaHeaders } from './ollamaHost';

export class OllamaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OllamaError';
  }
}

export interface OllamaStreamParams {
  host: string;
  model: string;
  systemPrompt: string;
  messages: ChatApiMessage[];
  options?: Partial<GenerationOptions>;
  signal?: AbortSignal;
}

export const OllamaStream = async ({
  host,
  model,
  systemPrompt,
  messages,
  options,
  signal,
}: OllamaStreamParams): Promise<ReadableStream<Uint8Array>> => {
  const url = `${host}/api/chat`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT_DURATION);

  const onParentAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeoutId);
      throw new DOMException('Aborted', 'AbortError');
    }
    signal.addEventListener('abort', onParentAbort, { once: true });
  }

  const chatMessages: ChatApiMessage[] = [];
  if (systemPrompt && systemPrompt.trim().length > 0) {
    chatMessages.push({ role: 'system', content: systemPrompt.trim() });
  }
  for (const m of messages) {
    chatMessages.push({
      role: m.role,
      content: m.content,
      ...(m.images && m.images.length > 0 ? { images: m.images } : {}),
    });
  }

  const sanitizedOptions: Record<string, number> = {};
  if (options?.temperature != null) sanitizedOptions.temperature = options.temperature;
  if (options?.top_p != null) sanitizedOptions.top_p = options.top_p;
  if (options?.top_k != null) sanitizedOptions.top_k = options.top_k;
  if (options?.repeat_penalty != null) sanitizedOptions.repeat_penalty = options.repeat_penalty;
  if (options?.num_ctx != null) sanitizedOptions.num_ctx = options.num_ctx;
  if (options?.num_predict != null) sanitizedOptions.num_predict = options.num_predict;
  if (options?.seed != null && !Number.isNaN(options.seed)) sanitizedOptions.seed = options.seed;

  try {
    const res = await fetch(url, {
      headers: buildOllamaHeaders({
        Accept: 'application/x-ndjson, application/json',
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
      }),
      method: 'POST',
      body: JSON.stringify({
        model,
        messages: chatMessages,
        stream: true,
        options: sanitizedOptions,
      }),
      redirect: 'error',
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (res.status !== 200) {
      let errorMsg = `Ollama returned HTTP ${res.status}`;
      try {
        const result = await res.json();
        if (result?.error) errorMsg = result.error;
      } catch {
        // ignore JSON parse failure
      }
      throw new OllamaError(errorMsg);
    }

    if (!res.body) {
      throw new OllamaError('Ollama returned an empty response body.');
    }

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const upstreamReader = res.body.getReader();

    return new ReadableStream<Uint8Array>({
      async start(streamController) {
        let buffer = '';

        const emitEvent = (payload: Record<string, unknown>) => {
          streamController.enqueue(encoder.encode(JSON.stringify(payload) + '\n'));
        };

        const processItems = (items: any[]) => {
          for (const parsed of items) {
            if (parsed?.error) {
              throw new OllamaError(String(parsed.error));
            }
            const thinking = parsed?.message?.thinking;
            if (typeof thinking === 'string' && thinking.length > 0) {
              emitEvent({ type: 'thinking', content: thinking });
            }
            const content = parsed?.message?.content ?? parsed?.response;
            if (typeof content === 'string' && content.length > 0) {
              emitEvent({ type: 'token', content });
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

              emitEvent({
                type: 'meta',
                evalCount,
                promptTokens,
                tokensPerSec,
                durationMs,
              });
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

          const finalTail = decoder.decode();
          const { items } = parseNdjsonLines(buffer, finalTail + '\n');
          processItems(items);

          streamController.close();
        } catch (e: any) {
          if (e?.name === 'AbortError') {
            streamController.close();
          } else {
            streamController.error(e);
          }
        } finally {
          if (signal) {
            signal.removeEventListener('abort', onParentAbort);
          }
        }
      },
      cancel() {
        controller.abort();
        upstreamReader.cancel().catch(() => {});
        if (signal) {
          signal.removeEventListener('abort', onParentAbort);
        }
      },
    });
  } catch (error) {
    clearTimeout(timeoutId);
    if (signal) {
      signal.removeEventListener('abort', onParentAbort);
    }

    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new OllamaError(
        `Could not connect to Ollama at ${host}. Ensure Ollama is running ("ollama serve") or update the host in Settings.`,
      );
    }

    throw error;
  }
};
