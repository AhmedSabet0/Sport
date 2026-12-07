export type ContentPart = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | ContentPart[];
}

export type AiErrorKind =
  | 'config'
  | 'auth'
  | 'credits'
  | 'rate_limit'
  | 'bad_request'
  | 'server'
  | 'network'
  | 'timeout'
  | 'bad_response';

export class AiError extends Error {
  readonly kind: AiErrorKind;
  readonly status?: number;

  constructor(kind: AiErrorKind, message: string, status?: number) {
    super(message);
    this.name = 'AiError';
    this.kind = kind;
    this.status = status;
  }
}

export interface ChatRequest {
  apiKey: string;
  baseUrl: string;
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export interface ChatResponse {
  content: string;
  model: string;
  usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number; cost?: number };
}

export const APP_TITLE = 'Sport AI';
export const APP_URL = 'https://github.com/AhmedSabet0/sport';

export function errorKindForStatus(status: number): AiErrorKind {
  if (status === 401 || status === 403) return 'auth';
  if (status === 402) return 'credits';
  if (status === 429) return 'rate_limit';
  if (status === 400 || status === 404 || status === 413 || status === 422) return 'bad_request';
  return 'server';
}

export function friendlyMessage(kind: AiErrorKind, detail: string): string {
  switch (kind) {
    case 'auth':
      return 'OpenRouter rejected the API key. Check it in Settings.';
    case 'credits':
      return 'Your OpenRouter account is out of credits.';
    case 'rate_limit':
      return 'Rate limited by OpenRouter. Wait a moment and try again.';
    case 'bad_request':
      return `The model refused the request: ${detail}`;
    default:
      return detail;
  }
}

export function extractErrorDetail(body: unknown, fallback: string): string {
  if (body && typeof body === 'object' && 'error' in body) {
    const err = (body as { error: unknown }).error;
    if (typeof err === 'string') return err;
    if (err && typeof err === 'object' && 'message' in err && typeof (err as { message: unknown }).message === 'string') {
      return (err as { message: string }).message;
    }
  }
  return fallback;
}

function contentToText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (part && typeof part === 'object' && 'text' in part ? String((part as { text: unknown }).text) : ''))
      .join('');
  }
  return '';
}

export async function chatCompletion(req: ChatRequest): Promise<ChatResponse> {
  if (!req.apiKey) throw new AiError('config', 'Add your OpenRouter API key in Settings first.');
  if (!req.model) throw new AiError('config', 'No AI model selected. Pick one in Settings.');
  const doFetch = req.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), req.timeoutMs ?? 120_000);
  const body: Record<string, unknown> = {
    model: req.model,
    messages: req.messages,
    temperature: req.temperature ?? 0.3,
  };
  if (req.maxTokens) body.max_tokens = req.maxTokens;
  if (req.jsonMode) body.response_format = { type: 'json_object' };

  let response: Response;
  try {
    response = await doFetch(`${req.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${req.apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': APP_URL,
        'X-Title': APP_TITLE,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (e) {
    const aborted = controller.signal.aborted || (e instanceof Error && e.name === 'AbortError');
    if (aborted) throw new AiError('timeout', 'The AI took too long to answer. Try again.');
    throw new AiError('network', 'Could not reach the AI service. Check your internet connection.');
  } finally {
    clearTimeout(timer);
  }

  const text = await response.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (!response.ok) {
    const kind = errorKindForStatus(response.status);
    const detail = extractErrorDetail(json, `HTTP ${response.status}`);
    throw new AiError(kind, friendlyMessage(kind, detail), response.status);
  }

  if (!json || typeof json !== 'object') {
    throw new AiError('bad_response', 'The AI service returned an unreadable response.');
  }
  if ('error' in json && (json as { error: unknown }).error) {
    const detail = extractErrorDetail(json, 'Unknown provider error');
    throw new AiError('server', `The AI provider failed: ${detail}`);
  }
  const data = json as {
    model?: string;
    choices?: { message?: { content?: unknown }; finish_reason?: string }[];
    usage?: ChatResponse['usage'];
  };
  const choice = data.choices?.[0];
  const content = contentToText(choice?.message?.content).trim();
  if (!content) {
    const reason = choice?.finish_reason === 'length' ? ' (ran out of tokens)' : '';
    throw new AiError('bad_response', `The AI returned an empty answer${reason}. Try again or pick another model.`);
  }
  return { content, model: data.model ?? req.model, usage: data.usage };
}

export interface ModelInfo {
  id: string;
  name: string;
  inputModalities: string[];
  outputModalities: string[];
  promptPricePerM: number | null;
  completionPricePerM: number | null;
  contextLength: number | null;
}

/** Public model catalogue (no key needed). */
export async function listModels(baseUrl: string, fetchImpl?: typeof fetch): Promise<ModelInfo[]> {
  const doFetch = fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await doFetch(`${baseUrl.replace(/\/+$/, '')}/models`);
  } catch {
    throw new AiError('network', 'Could not load the model list. Check your internet connection.');
  }
  if (!response.ok) throw new AiError(errorKindForStatus(response.status), `Model list failed: HTTP ${response.status}`);
  const json = (await response.json()) as { data?: unknown[] };
  const price = (value: unknown) => {
    const n = typeof value === 'string' ? Number(value) : typeof value === 'number' ? value : NaN;
    return Number.isFinite(n) ? n * 1_000_000 : null;
  };
  return (json.data ?? [])
    .map((raw) => {
      const m = raw as {
        id?: string;
        name?: string;
        context_length?: number;
        architecture?: { input_modalities?: string[]; output_modalities?: string[]; modality?: string };
        pricing?: { prompt?: unknown; completion?: unknown };
      };
      const modalities =
        m.architecture?.input_modalities ??
        (m.architecture?.modality ? m.architecture.modality.split('->')[0].split('+') : ['text']);
      const outputs =
        m.architecture?.output_modalities ??
        (m.architecture?.modality?.includes('->') ? m.architecture.modality.split('->')[1].split('+') : ['text']);
      return {
        id: m.id ?? '',
        name: m.name ?? m.id ?? '',
        inputModalities: modalities,
        outputModalities: outputs,
        promptPricePerM: price(m.pricing?.prompt),
        completionPricePerM: price(m.pricing?.completion),
        contextLength: typeof m.context_length === 'number' ? m.context_length : null,
      };
    })
    .filter((m) => m.id.length > 0);
}
