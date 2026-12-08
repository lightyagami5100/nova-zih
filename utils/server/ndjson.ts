export interface NdjsonParseResult {
  items: any[];
  rest: string;
}

/**
 * Splits a buffered NDJSON stream chunk on newlines, returning parsed JSON objects
 * and any trailing incomplete line buffer.
 */
export function parseNdjsonLines(buffer: string, chunk: string): NdjsonParseResult {
  const combined = buffer + chunk;
  const lines = combined.split('\n');
  const rest = lines.pop() ?? '';
  const items: any[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    try {
      items.push(JSON.parse(line));
    } catch {
      // Ignore malformed partial/non-JSON lines
    }
  }

  return { items, rest };
}

