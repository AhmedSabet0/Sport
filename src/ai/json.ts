/** Finds the end of the JSON value that starts at `start`, honouring strings and escapes. */
function findBalancedEnd(text: string, start: number): number {
  const open = text[start];
  const close = open === '{' ? '}' : ']';
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function tryParse(text: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    // Models sometimes leave trailing commas.
    try {
      return { ok: true, value: JSON.parse(text.replace(/,\s*([}\]])/g, '$1')) };
    } catch {
      return { ok: false };
    }
  }
}

/**
 * Pulls the first JSON object/array out of a model reply: handles ```json fences,
 * prose before/after the JSON, and trailing commas.
 */
export function extractJson(reply: string): unknown {
  const text = reply.trim();
  const direct = tryParse(text);
  if (direct.ok) return direct.value;

  const fence = text.match(/```(?:json|JSON)?\s*([\s\S]*?)```/);
  if (fence) {
    const fenced = tryParse(fence[1].trim());
    if (fenced.ok) return fenced.value;
  }

  for (let i = 0; i < text.length; i++) {
    if (text[i] !== '{' && text[i] !== '[') continue;
    const end = findBalancedEnd(text, i);
    if (end === -1) continue;
    const candidate = tryParse(text.slice(i, end + 1));
    if (candidate.ok) return candidate.value;
  }
  throw new SyntaxError('No valid JSON found in the AI reply');
}
