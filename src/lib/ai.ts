import { AiError } from '../ai/openrouter';
import type { AiContext } from '../ai/services';
import type { Db } from '../db/db';
import { getAiConfig } from '../db/settings';
import { getApiKey } from './secure';

export async function loadAiContext(db: Db): Promise<AiContext> {
  const [apiKey, config] = await Promise.all([getApiKey(), getAiConfig(db)]);
  if (!apiKey) throw new AiError('config', 'Add your OpenRouter API key in Settings first.');
  return { apiKey, config };
}
