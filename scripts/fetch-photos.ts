/**
 * Downloads the web photos chosen in assets/machines/photos.json into assets/machines/<key>.photo.jpg,
 * from Openverse or Wikimedia Commons, and records each photo's credit in assets/machines/photo-credits.json.
 * Only openly licensed photos are accepted (CC0, public domain, CC BY, CC BY-SA), so they can ship in the app
 * with a credit. Only new or changed picks are downloaded. Runs on GitHub Actions (workflow "Machine photos").
 * Run: npx tsx scripts/fetch-photos.ts [key ...]   then: node scripts/build-picture-index.mjs
 */
import { appendFileSync, existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { isCatalogKey } from '../src/domain/catalog';
import {
  cleanCreator,
  commonsLicense,
  openverseLicense,
  parsePicks,
  pickSettings,
  picksToFetch,
  stripHtml,
  type PhotoCreditRecord,
  type PhotoPick,
} from './photos-lib';

const DIR = join(process.cwd(), 'assets', 'machines');
const PICKS = join(DIR, 'photos.json');
const CREDITS = join(DIR, 'photo-credits.json');
const UA = 'SportAI/0.5 (https://github.com/AhmedSabet0/Sport; machine photos bundled with credit)';
const PAD = '#1A2330';

function summary(line: string) {
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line}\n`);
}

async function get(url: string, timeoutMs = 60_000): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(timeoutMs) });
    if (res.ok) return res;
    if ((res.status === 429 || res.status >= 500) && attempt < 4) {
      await new Promise((r) => setTimeout(r, attempt * 15_000));
      continue;
    }
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
}

type Found = { imageUrls: string[]; credit: Omit<PhotoCreditRecord, 'source' | 'id'> };

async function fromOpenverse(id: string): Promise<Found> {
  const r = (await (await get(`https://api.openverse.org/v1/images/${encodeURIComponent(id)}/`)).json()) as Record<string, unknown>;
  const license = openverseLicense(r.license as string, r.license_version as string);
  if (!license) throw new Error(`license "${String(r.license)}" may not be bundled`);
  return {
    imageUrls: [r.url, r.thumbnail].filter((u): u is string => typeof u === 'string' && u.length > 0),
    credit: {
      title: typeof r.title === 'string' && r.title ? r.title : undefined,
      creator: cleanCreator(r.creator as string),
      license,
      licenseUrl: typeof r.license_url === 'string' ? r.license_url : undefined,
      sourceUrl: String(r.foreign_landing_url || `https://openverse.org/image/${id}`),
    },
  };
}

async function fromCommons(title: string): Promise<Found> {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
    iiurlwidth: '1600',
    titles: title,
  });
  const data = (await (await get(`https://commons.wikimedia.org/w/api.php?${params}`)).json()) as {
    query?: { pages?: { missing?: boolean; imageinfo?: Record<string, unknown>[] }[] };
  };
  const page = data.query?.pages?.[0];
  const info = page?.imageinfo?.[0];
  if (!page || page.missing || !info) throw new Error('file not found on Commons');
  const meta = (info.extmetadata ?? {}) as Record<string, { value?: string } | undefined>;
  const license = commonsLicense(meta.LicenseShortName?.value);
  if (!license) throw new Error(`license "${String(meta.LicenseShortName?.value)}" may not be bundled`);
  const objectName = stripHtml(meta.ObjectName?.value ?? '');
  return {
    imageUrls: [info.thumburl, info.url].filter((u): u is string => typeof u === 'string' && u.length > 0),
    credit: {
      title: objectName || title.replace(/^File:/, '').replace(/\.[a-z]+$/i, ''),
      creator: cleanCreator(meta.Artist?.value),
      license,
      licenseUrl: meta.LicenseUrl?.value || undefined,
      sourceUrl: String(info.descriptionurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(title)}`),
    },
  };
}

async function download(urls: string[]): Promise<Buffer> {
  let last: unknown;
  for (const url of urls) {
    try {
      return Buffer.from(await (await get(url, 90_000)).arrayBuffer());
    } catch (e) {
      last = e;
    }
  }
  throw last instanceof Error ? last : new Error('no image URL');
}

async function toJpeg(input: Buffer, pick: PhotoPick): Promise<Buffer> {
  const pad = pick.pad ?? PAD;
  const oriented = await sharp(input).rotate().toBuffer();
  return sharp(pick.trim ? await sharp(oriented).trim({ threshold: 30 }).toBuffer() : oriented)
    .flatten({ background: pad })
    .resize(960, 720, { fit: pick.fit ?? 'cover', position: pick.position ?? 'attention', background: pad })
    .jpeg({ quality: 80, mozjpeg: true })
    .toBuffer();
}

async function main() {
  const picks = parsePicks(JSON.parse(readFileSync(PICKS, 'utf8')), isCatalogKey);
  const credits: Record<string, PhotoCreditRecord> = existsSync(CREDITS) ? JSON.parse(readFileSync(CREDITS, 'utf8')) : {};
  const fileOf = (key: string) => join(DIR, `${key}.photo.jpg`);

  // Photos that are no longer picked go away with their credit.
  for (const file of readdirSync(DIR)) {
    const key = file.endsWith('.photo.jpg') ? file.slice(0, -'.photo.jpg'.length) : null;
    if (key && !picks[key]) {
      rmSync(join(DIR, file));
      delete credits[key];
      summary(`- removed ${key}`);
    }
  }
  for (const key of Object.keys(credits)) {
    if (!picks[key]) delete credits[key];
    else credits[key].creator = cleanCreator(credits[key].creator);
  }

  const only = process.argv.slice(2);
  const todo = picksToFetch(picks, credits, (key) => existsSync(fileOf(key))).filter((k) => !only.length || only.includes(k));
  summary(`### Machine photos\n${Object.keys(picks).length} picked, ${todo.length} to download.`);

  const failed: string[] = [];
  for (const key of todo) {
    const pick = picks[key];
    try {
      const found = pick.source === 'openverse' ? await fromOpenverse(pick.id) : await fromCommons(pick.id);
      const jpeg = await toJpeg(await download(found.imageUrls), pick);
      writeFileSync(fileOf(key), jpeg);
      credits[key] = { source: pick.source, id: pick.id, settings: pickSettings(pick), ...found.credit };
      summary(`- ✅ ${key}: ${found.credit.creator} · ${found.credit.license} (${Math.round(jpeg.length / 1024)} KB)`);
    } catch (e) {
      failed.push(key);
      summary(`- ❌ ${key}: ${e instanceof Error ? e.message : String(e)}`);
    }
    await new Promise((r) => setTimeout(r, 3000));
  }

  const sorted = Object.fromEntries(Object.entries(credits).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(CREDITS, `${JSON.stringify(sorted, null, 2)}\n`);
  if (failed.length) summary(`\n⚠️ ${failed.length} photo(s) failed: ${failed.join(', ')}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
