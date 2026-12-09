import { OLLAMA_HOST } from '@/utils/app/const';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

function isPrivateLanIpv4(hostname: string): boolean {
  const parts = hostname.split('.');
  if (parts.length !== 4) return false;
  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;

  // Reject link-local / cloud metadata (169.254.0.0/16) and unspecified (0.0.0.0)
  if (nums[0] === 0 || (nums[0] === 169 && nums[1] === 254)) return false;

  if (nums[0] === 10) return true;
  if (nums[0] === 192 && nums[1] === 168) return true;
  if (nums[0] === 172 && nums[1] >= 16 && nums[1] <= 31) return true;
  return false;
}

function safeFallbackHost(): string {
  try {
    const u = new URL(OLLAMA_HOST || 'http://127.0.0.1:11434');
    if (u.protocol === 'http:' || u.protocol === 'https:') {
      return u.origin;
    }
  } catch {
    // ignore
  }
  return 'http://127.0.0.1:11434';
}

/**
 * Resolves and validates the target Ollama origin against a strict SSRF allowlist.
 * Only permits loopback hosts, the configured OLLAMA_HOST origin, or RFC1918 LAN
 * hosts when ALLOW_LAN_OLLAMA=true. Rejects credentials, paths, and metadata IPs.
 */
export function resolveOllamaHost(req: Request, bodyHost?: string): string {
  const fallback = safeFallbackHost();
  const headerHost = req.headers.get('x-ollama-host') || undefined;
  const candidate = (bodyHost || headerHost || '').trim();
  if (!candidate) return fallback;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return fallback;
    }
    // Reject embedded credentials
    if (parsed.username || parsed.password) {
      return fallback;
    }

    const hostLower = parsed.hostname.toLowerCase();

    // Explicitly block cloud metadata & link-local hostnames
    if (
      hostLower === 'metadata.google.internal' ||
      hostLower.startsWith('169.254.') ||
      hostLower.startsWith('fe80:') ||
      hostLower === '0.0.0.0'
    ) {
      return fallback;
    }

    const isLoopback = LOOPBACK_HOSTS.has(hostLower);
    const matchesEnvOrigin = parsed.origin === fallback;
    const allowLan =
      typeof process !== 'undefined' && process.env.ALLOW_LAN_OLLAMA === 'true';
    const isAllowedLan = allowLan && isPrivateLanIpv4(hostLower);

    if (isLoopback || matchesEnvOrigin || isAllowedLan) {
      return parsed.origin;
    }

    return fallback;
  } catch {
    return fallback;
  }
}

/**
 * Builds outbound request headers for Ollama calls, attaching Bearer auth
 * automatically when `OLLAMA_API_KEY` is configured on the server (e.g. Ollama Cloud).
 */
export function buildOllamaHeaders(
  extra: Record<string, string> = {},
): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  const apiKey =
    typeof process !== 'undefined' ? process.env.OLLAMA_API_KEY?.trim() : '';
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  return headers;
}

/**
 * Edge-runtime-safe fetch wrapper that disables automatic redirects (`redirect: 'manual'`)
 * and explicitly rejects 3xx responses to preserve SSRF protection on Vercel Edge & Node.
 */
export async function safeEdgeFetch(
  url: string,
  init: RequestInit = {},
): Promise<Response> {
  const res = await fetch(url, { ...init, redirect: 'manual' });
  if (res.status >= 300 && res.status < 400) {
    throw new Error(`Upstream redirected with HTTP ${res.status}`);
  }
  return res;
}
