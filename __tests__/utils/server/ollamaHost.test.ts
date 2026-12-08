import { describe, expect, it } from 'vitest';
import { resolveOllamaHost } from '@/utils/server/ollamaHost';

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

