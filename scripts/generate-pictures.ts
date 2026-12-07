/**
 * Generates AI machine pictures once, on GitHub Actions, into assets/machines/<key>.ai.jpg.
 * Needs the OPENROUTER_API_KEY secret. Settings come from env (SCOPE, KEYS, MODEL) or assets/machines/request.json.
 * Run: npx tsx scripts/generate-pictures.ts
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { catalogSubject, generateImage, machinePicturePrompt } from '../src/ai/images';
import { AiError } from '../src/ai/openrouter';
import { CATALOG_IN_ORDER } from '../src/domain/catalog';
import { PICTURE_SCOPES, selectPictureTargets, type PictureScope } from './pictures-lib';

const DIR = join(process.cwd(), 'assets', 'machines');
const REQUEST = join(DIR, 'request.json');

function summary(line: string) {
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line}\n`);
}

async function main() {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    summary('⚠️ OPENROUTER_API_KEY secret is not set. Add it in the repo: Settings → Secrets and variables → Actions → New repository secret.');
    return;
  }
  const request = existsSync(REQUEST) ? (JSON.parse(readFileSync(REQUEST, 'utf8')) as Record<string, unknown>) : {};
  const scopeRaw = String(process.env.SCOPE || request.scope || 'missing');
  const scope: PictureScope = (PICTURE_SCOPES as string[]).includes(scopeRaw) ? (scopeRaw as PictureScope) : 'missing';
  const keys = (process.env.KEYS ? process.env.KEYS.split(',') : Array.isArray(request.keys) ? request.keys.map(String) : [])
    .map((k) => k.trim())
    .filter(Boolean);
  const model = String(process.env.MODEL || request.model || 'google/gemini-3.1-flash-image');

  const targets = selectPictureTargets(CATALOG_IN_ORDER, readdirSync(DIR), scope, keys);
  summary(`### Machine pictures\nScope **${scope}**, model \`${model}\`: ${targets.length} picture(s) to make.`);

  const queue = [...targets];
  const failed: string[] = [];
  let made = 0;
  let cost = 0;
  let fatal = false;

  const worker = async () => {
    while (queue.length > 0 && !fatal) {
      const item = queue.shift()!;
      try {
        const image = await generateImage({
          apiKey,
          baseUrl: 'https://openrouter.ai/api/v1',
          model,
          prompt: machinePicturePrompt(catalogSubject(item)),
          aspectRatio: '4:3',
          timeoutMs: 180_000,
        });
        const jpeg = await sharp(Buffer.from(image.base64, 'base64'))
          .flatten({ background: '#ffffff' })
          .resize(960, 720, { fit: 'contain', background: '#ffffff' })
          .jpeg({ quality: 82, mozjpeg: true })
          .toBuffer();
        writeFileSync(join(DIR, `${item.key}.ai.jpg`), jpeg);
        made += 1;
        cost += image.cost ?? 0;
        console.log(`✓ ${item.key} (${Math.round(jpeg.length / 1024)} KB${image.cost ? `, $${image.cost.toFixed(3)}` : ''})`);
      } catch (e) {
        failed.push(item.key);
        console.log(`✗ ${item.key}: ${e instanceof Error ? e.message : String(e)}`);
        if (e instanceof AiError && (e.kind === 'auth' || e.kind === 'credits' || e.kind === 'config')) fatal = true;
      }
    }
  };
  await Promise.all([worker(), worker(), worker()]);

  execFileSync('node', ['scripts/build-picture-index.mjs'], { stdio: 'inherit' });
  summary(`Made **${made}**, failed **${failed.length}**${failed.length ? ` (${failed.join(', ')})` : ''}, cost about **$${cost.toFixed(2)}**.`);
  if (targets.length > 0 && made === 0) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
