import { AiError, APP_TITLE, APP_URL, errorKindForStatus, extractErrorDetail, friendlyMessage } from './openrouter';

export interface ImageRequest {
  apiKey: string;
  baseUrl: string;
  model: string;
  prompt: string;
  aspectRatio?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export interface GeneratedImage {
  base64: string;
  mediaType: string;
  /** USD, when the provider reports it. */
  cost: number | null;
}

const DATA_URL = /^data:(image\/[a-z+.-]+);base64,(.+)$/is;

function headers(apiKey: string): Record<string, string> {
  return {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    'HTTP-Referer': APP_URL,
    'X-Title': APP_TITLE,
  };
}

async function post(
  req: ImageRequest,
  path: string,
  body: unknown,
): Promise<{ status: number; ok: boolean; json: unknown }> {
  const doFetch = req.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), req.timeoutMs ?? 150_000);
  try {
    const response = await doFetch(`${req.baseUrl.replace(/\/+$/, '')}${path}`, {
      method: 'POST',
      headers: headers(req.apiKey),
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await response.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { status: response.status, ok: response.ok, json };
  } catch (e) {
    const aborted = controller.signal.aborted || (e instanceof Error && e.name === 'AbortError');
    if (aborted) throw new AiError('timeout', 'Creating the picture took too long. Try again.');
    throw new AiError('network', 'Could not reach the AI service. Check your internet connection.');
  } finally {
    clearTimeout(timer);
  }
}

function fail(status: number, json: unknown): never {
  const kind = errorKindForStatus(status);
  throw new AiError(kind, friendlyMessage(kind, extractErrorDetail(json, `HTTP ${status}`)), status);
}

function costOf(json: unknown): number | null {
  const usage = (json as { usage?: { cost?: unknown } } | null)?.usage;
  return typeof usage?.cost === 'number' ? usage.cost : null;
}

/** Finds the first base64 image in a chat-completions reply (message.images or image parts in content). */
export function imageFromChatReply(json: unknown): GeneratedImage | null {
  const message = (json as { choices?: { message?: Record<string, unknown> }[] } | null)?.choices?.[0]?.message;
  if (!message) return null;
  const candidates: unknown[] = [];
  if (Array.isArray(message.images)) candidates.push(...message.images);
  if (Array.isArray(message.content)) candidates.push(...message.content);
  for (const c of candidates) {
    const url = (c as { image_url?: { url?: unknown } })?.image_url?.url;
    if (typeof url === 'string') {
      const m = url.match(DATA_URL);
      if (m) return { mediaType: m[1].toLowerCase(), base64: m[2].replace(/\s+/g, ''), cost: costOf(json) };
    }
  }
  return null;
}

/**
 * Generates one image. Uses OpenRouter's image endpoint (JPEG, 1K) and falls back to
 * chat completions with image output for proxies that do not have /images.
 */
export async function generateImage(req: ImageRequest): Promise<GeneratedImage> {
  if (!req.apiKey) throw new AiError('config', 'Add your OpenRouter API key in Settings first.');
  if (!req.model) throw new AiError('config', 'No picture model selected. Pick one in Settings.');
  const aspect = req.aspectRatio ?? '4:3';

  const primary = await post(req, '/images', {
    model: req.model,
    prompt: req.prompt,
    n: 1,
    aspect_ratio: aspect,
    resolution: '1K',
    output_format: 'jpeg',
    output_compression: 82,
  });
  if (primary.ok) {
    const item = (primary.json as { data?: { b64_json?: unknown; media_type?: unknown }[] } | null)?.data?.[0];
    if (item && typeof item.b64_json === 'string' && item.b64_json.length > 100) {
      return {
        base64: item.b64_json,
        mediaType: typeof item.media_type === 'string' ? item.media_type : 'image/jpeg',
        cost: costOf(primary.json),
      };
    }
    throw new AiError('bad_response', 'The picture model returned no image. Try again or pick another picture model.');
  }
  if (primary.status !== 404 && primary.status !== 405) fail(primary.status, primary.json);

  const chat = await post(req, '/chat/completions', {
    model: req.model,
    messages: [{ role: 'user', content: req.prompt }],
    modalities: ['image', 'text'],
    image_config: { aspect_ratio: aspect },
  });
  if (!chat.ok) fail(chat.status, chat.json);
  const image = imageFromChatReply(chat.json);
  if (!image) throw new AiError('bad_response', 'The picture model returned no image. Try again or pick another picture model.');
  return image;
}

export interface PictureSubject {
  name: string;
  hint?: string;
  muscles: string[];
  exercise?: string;
}

/** Picture subject for a checklist machine: its name, how it looks, muscles and main exercise. */
export function catalogSubject(item: {
  name: string;
  hint: string;
  muscles: string[];
  exercises: { name: string }[];
}): PictureSubject {
  return { name: item.name, hint: item.hint, muscles: item.muscles, exercise: item.exercises[0]?.name };
}

/** Prompt for a clean anatomical exercise illustration of someone using the machine. */
export function machinePicturePrompt(subject: PictureSubject): string {
  const muscles = subject.muscles.filter((m) => m !== 'other' && m !== 'cardio').map((m) => m.replace(/_/g, ' '));
  const lines = [
    'Clean 3D anatomical fitness illustration for an exercise guide, on a plain pure-white background.',
    `Subject: a fit male athlete with smooth light-grey skin and short dark hair, wearing dark-grey shorts, using a ${subject.name} in a commercial gym.`,
    subject.hint ? `What the equipment looks like: ${subject.hint}` : '',
    subject.exercise ? `He is doing "${subject.exercise}", caught in the middle of the movement with correct technique.` : '',
    'Side or three-quarter side view, the whole body and the whole piece of equipment visible and centred, realistic proportions and mechanics.',
    muscles.length
      ? `The working muscles (${muscles.join(', ')}) are highlighted in red on the body; every other muscle stays neutral grey.`
      : 'The body is neutral grey with defined muscles.',
    'The equipment is rendered in light-grey and white metal with black pads, black weight plates or a black weight stack, and thin black cables where relevant.',
    'Soft studio lighting, crisp edges. No text, no labels, no arrows, no logos, no watermark, no background scenery.',
  ];
  return lines.filter(Boolean).join('\n');
}
