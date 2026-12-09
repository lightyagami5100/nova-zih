import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildOllamaHeaders,
  resolveOllamaHost,
  safeEdgeFetch,
} from '@/utils/server/ollamaHost';

function makeReq(headerHost?: string): Request {
  const headers = new Headers();
  if (headerHost) headers.set('x-ollama-host', headerHost);
  return new Request('http://localhost:3000/api/health', { headers });
}

describe('resolveOllamaHost SSRF protection', () => {
  it('allows loopback hosts and strips paths/query', () => {
    expect(resolveOllamaHost(makeReq('http://127.0.0.1:11434/some/path?x=1'))).toBe(
      'http://127.0.0.1:11434',
    );
    expect(resolveOllamaHost(makeReq('http://localhost:11434'))).toBe(
      'http://localhost:11434',
    );
  });

  it('rejects cloud metadata, external hosts, embedded creds, and non-http protocols', () => {
    const fallback = 'http://127.0.0.1:11434';
    expect(resolveOllamaHost(makeReq('http://169.254.169.254/latest/meta-data'))).toBe(
      fallback,
    );
    expect(resolveOllamaHost(makeReq('http://metadata.google.internal'))).toBe(fallback);
    expect(resolveOllamaHost(makeReq('https://evil.example.com'))).toBe(fallback);
    expect(resolveOllamaHost(makeReq('http://user:pass@localhost:11434'))).toBe(fallback);
    expect(resolveOllamaHost(makeReq('file:///etc/passwd'))).toBe(fallback);
    expect(resolveOllamaHost(makeReq(), 'http://10.0.0.5:11434')).toBe(fallback);
  });
});

describe('buildOllamaHeaders', () => {
  const originalKey = process.env.OLLAMA_API_KEY;

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.OLLAMA_API_KEY;
    } else {
      process.env.OLLAMA_API_KEY = originalKey;
    }
  });

  it('omits Authorization header when OLLAMA_API_KEY is unset or blank', () => {
    delete process.env.OLLAMA_API_KEY;
    expect(buildOllamaHeaders({ 'Content-Type': 'application/json' })).toEqual({
      'Content-Type': 'application/json',
    });

    process.env.OLLAMA_API_KEY = '   ';
    expect(buildOllamaHeaders({ 'Content-Type': 'application/json' })).toEqual({
      'Content-Type': 'application/json',
    });
  });

  it('attaches Bearer Authorization header when OLLAMA_API_KEY is set', () => {
    process.env.OLLAMA_API_KEY = 'test-cloud-token';
    expect(buildOllamaHeaders({ 'Content-Type': 'application/json' })).toEqual({
      'Content-Type': 'application/json',
      Authorization: 'Bearer test-cloud-token',
    });
  });
});

describe('safeEdgeFetch', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses redirect: manual and rejects 3xx redirect responses', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: 'http://169.254.169.254' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    await expect(safeEdgeFetch('http://127.0.0.1:11434/api/tags')).rejects.toThrow(
      'Upstream redirected with HTTP 302',
    );
    expect(fetchSpy).toHaveBeenNthCalledWith(
      1,
      'http://127.0.0.1:11434/api/tags',
      expect.objectContaining({ redirect: 'manual' }),
    );

    const okRes = await safeEdgeFetch('http://127.0.0.1:11434/api/tags');
    expect(okRes.status).toBe(200);
  });
});

