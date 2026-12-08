import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BROWSER_OLLAMA_HOST,
  normalizeBrowserLocalHost,
} from '@/utils/app/browserOllama';

describe('normalizeBrowserLocalHost', () => {
  it('allows local loopback HTTP origins and strips trailing paths', () => {
    expect(normalizeBrowserLocalHost('http://127.0.0.1:11434/api/tags')).toBe(
      'http://127.0.0.1:11434',
    );
    expect(normalizeBrowserLocalHost('http://localhost:11435/')).toBe(
      'http://localhost:11435',
    );
  });

  it('rejects external origins, non-http protocols, and embedded credentials', () => {
    expect(normalizeBrowserLocalHost('https://evil.example.com')).toBe(
      DEFAULT_BROWSER_OLLAMA_HOST,
    );
    expect(normalizeBrowserLocalHost('http://192.168.1.50:11434')).toBe(
      DEFAULT_BROWSER_OLLAMA_HOST,
    );
    expect(normalizeBrowserLocalHost('http://user:pass@localhost:11434')).toBe(
      DEFAULT_BROWSER_OLLAMA_HOST,
    );
    expect(normalizeBrowserLocalHost('file:///etc/passwd')).toBe(
      DEFAULT_BROWSER_OLLAMA_HOST,
    );
  });
});

