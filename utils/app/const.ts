export const DEFAULT_SYSTEM_PROMPT =
  process.env.NEXT_PUBLIC_DEFAULT_SYSTEM_PROMPT ||
  'You are NOVA, a calm, thoughtful, and highly capable local AI assistant. Be clear, accurate, and concise.';

export const OLLAMA_HOST =
  (typeof process !== 'undefined' && process.env.OLLAMA_HOST) ||
  'http://127.0.0.1:11434';

export const DEFAULT_TEMPERATURE = parseFloat(
  process.env.NEXT_PUBLIC_DEFAULT_TEMPERATURE || '0.7',
);

export const DEFAULT_TOP_P = 0.9;
export const DEFAULT_TOP_K = 40;
export const DEFAULT_REPEAT_PENALTY = 1.1;
export const DEFAULT_NUM_CTX = 8192;
export const DEFAULT_NUM_PREDICT = 2048;
export const DEFAULT_MAX_CONTEXT_MESSAGES = 24;

// Timeout for API requests in milliseconds (default: 10 minutes)
export const API_TIMEOUT_DURATION = parseInt(
  process.env.NEXT_PUBLIC_API_TIMEOUT || '600000',
  10,
);
