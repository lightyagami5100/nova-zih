import { useCallback } from 'react';

import { useFetch } from '@/hooks/useFetch';
import { getSettings } from '@/utils/app/settings';
import { parseNdjsonLines } from '@/utils/server/ndjson';
import { OllamaHealth, OllamaModel, OllamaModelDetail } from '@/types/ollama';

export interface PullProgressEvent {
  status?: string;
  digest?: string;
  total?: number;
  completed?: number;
  error?: string;
}

function buildHeaders(): Record<string, string> {
  const settings = getSettings();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (settings.ollamaHost && settings.ollamaHost.trim()) {
    headers['x-ollama-host'] = settings.ollamaHost.trim();
  }
  return headers;
}

const useApiService = () => {
  const fetchService = useFetch();

  const getModels = useCallback((): Promise<OllamaModel[]> => {
    return fetchService.get(`/api/models`, {
      headers: buildHeaders(),
    });
  }, [fetchService]);

  const getModelDetails = useCallback(
    (name: string): Promise<OllamaModelDetail> => {
      return fetchService.post(`/api/modeldetails`, {
        headers: buildHeaders(),
        body: { name },
      });
    },
    [fetchService],
  );

  const getHealth = useCallback(
    (overrideHost?: string): Promise<OllamaHealth> => {
      const headers = buildHeaders();
      if (overrideHost !== undefined) {
        if (overrideHost.trim()) {
          headers['x-ollama-host'] = overrideHost.trim();
        } else {
          delete headers['x-ollama-host'];
        }
      }
      return fetchService.get(`/api/health`, { headers });
    },
    [fetchService],
  );

  const deleteModel = useCallback(
    (name: string): Promise<{ ok: boolean; name: string }> => {
      return fetchService.post(`/api/delete-model`, {
        headers: buildHeaders(),
        body: { name },
      });
    },
    [fetchService],
  );

  const pullModelStream = useCallback(
    async (
      name: string,
      onProgress: (ev: PullProgressEvent) => void,
      signal?: AbortSignal,
    ): Promise<void> => {
      const res = await fetch('/api/pull', {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify({ name }),
        signal,
      });

      if (!res.ok || !res.body) {
        let msg = `Failed to pull model (HTTP ${res.status})`;
        try {
          const err = await res.json();
          msg = err?.message || err?.error || msg;
        } catch {
          // ignore
        }
        throw new Error(msg);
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
    },
    [],
  );

  return {
    getModels,
    getModelDetails,
    getHealth,
    deleteModel,
    pullModelStream,
  };
};

export default useApiService;
