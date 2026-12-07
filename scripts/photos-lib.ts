/** Helpers for scripts/fetch-photos.ts: which web photos may be bundled, and how they are credited. */

export type PhotoSource = 'openverse' | 'commons';

export type PhotoPick = {
  source: PhotoSource;
  /** Openverse image id, or a Wikimedia Commons file title ("File:Name.jpg"). */
  id: string;
  /** cover crops to 4:3 (default), contain keeps the whole photo and pads it. */
  fit?: 'cover' | 'contain';
  /** Where to crop for cover: attention (default), centre, top, bottom, left, right… */
  position?: string;
  /** Padding colour for contain, e.g. #FFFFFF for product shots on white. */
  pad?: string;
  /** Cut away plain borders (e.g. black bars) before resizing. */
  trim?: boolean;
};

export type PhotoCreditRecord = {
  source: PhotoSource;
  id: string;
  /** The pick's crop settings when it was downloaded (see pickSettings). */
  settings?: string;
  title?: string;
  creator: string;
  license: string;
  licenseUrl?: string;
  sourceUrl: string;
};

const OPENVERSE_OPEN = new Set(['cc0', 'pdm', 'by', 'by-sa']);

/** Openverse license code → label, or null when it may not be bundled (NC, ND, sampling…). */
export function openverseLicense(code: string | null | undefined, version?: string | null): string | null {
  const c = (code ?? '').toLowerCase();
  if (!OPENVERSE_OPEN.has(c)) return null;
  if (c === 'pdm') return 'Public domain';
  if (c === 'cc0') return 'CC0 1.0';
  const v = version ? ` ${version}` : '';
  return c === 'by' ? `CC BY${v}` : `CC BY-SA${v}`;
}

/** Wikimedia Commons LicenseShortName → label, or null when it may not be bundled. */
export function commonsLicense(shortName: string | null | undefined): string | null {
  const name = stripHtml(shortName ?? '');
  if (!name || /\b(NC|ND)\b|non-?commercial|no ?deriv/i.test(name)) return null;
  if (/^cc0\b/i.test(name)) return 'CC0 1.0';
  if (/^public domain\b|^pd\b/i.test(name)) return 'Public domain';
  const m = name.match(/^CC[ -]BY(-SA)?(?:[ -](\d(?:\.\d)?))?/i);
  if (!m) return null;
  return `CC BY${m[1] ? '-SA' : ''}${m[2] ? ` ${m[2]}` : ''}`;
}

/** Plain text from the small HTML snippets Commons returns (artist links, etc.). */
export function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Short, single-line creator name for the on-picture credit. */
export function cleanCreator(raw: string | null | undefined): string {
  const text = stripHtml(raw ?? '')
    // Commons: "No machine-readable author provided. Name assumed (based on copyright claims)."
    .replace(/^No machine-readable author provided\.\s*(.+?)\s+assumed\b.*$/i, '$1')
    // Flickr: "Name ( photos · photo sets )"
    .replace(/\s*\(\s*photos?\b[^)]*\)\s*$/i, '')
    .replace(/^(photo|image|picture)\s*(taken\s*)?(by|:)\s*/i, '')
    .trim();
  if (!text) return 'Unknown author';
  return text.length > 48 ? `${text.slice(0, 47)}…` : text;
}

/** Validates the picks file: { picks: { <catalog key>: PhotoPick } }. Returns the picks or throws. */
export function parsePicks(raw: unknown, isKey: (key: string) => boolean): Record<string, PhotoPick> {
  const picks = (raw as { picks?: unknown } | null)?.picks;
  if (!picks || typeof picks !== 'object' || Array.isArray(picks)) throw new Error('photos.json needs a "picks" object');
  const out: Record<string, PhotoPick> = {};
  for (const [key, value] of Object.entries(picks as Record<string, unknown>)) {
    if (!isKey(key)) throw new Error(`photos.json: "${key}" is not a machine in the checklist`);
    const p = value as Partial<PhotoPick> | null;
    if (!p || (p.source !== 'openverse' && p.source !== 'commons') || typeof p.id !== 'string' || !p.id.trim()) {
      throw new Error(`photos.json: "${key}" needs a source (openverse or commons) and an id`);
    }
    if (p.source === 'commons' && !p.id.startsWith('File:')) throw new Error(`photos.json: "${key}" Commons id must start with File:`);
    if (p.fit !== undefined && p.fit !== 'cover' && p.fit !== 'contain') throw new Error(`photos.json: "${key}" fit must be cover or contain`);
    if (p.pad !== undefined && !/^#[0-9a-f]{6}$/i.test(String(p.pad))) throw new Error(`photos.json: "${key}" pad must be a colour like #FFFFFF`);
    out[key] = {
      source: p.source,
      id: p.id.trim(),
      ...(p.fit ? { fit: p.fit } : {}),
      ...(p.position ? { position: String(p.position) } : {}),
      ...(p.pad ? { pad: String(p.pad) } : {}),
      ...(p.trim === true ? { trim: true } : {}),
    };
  }
  return out;
}

/** Stable text of a pick's crop settings, to notice when they change. */
export function pickSettings(pick: PhotoPick): string {
  return JSON.stringify([pick.fit ?? 'cover', pick.position ?? 'attention', pick.pad ?? '', pick.trim === true]);
}

/** Picks that still need downloading: new, changed (photo or crop settings), or with the file missing. */
export function picksToFetch(
  picks: Record<string, PhotoPick>,
  credits: Record<string, PhotoCreditRecord>,
  hasFile: (key: string) => boolean,
): string[] {
  return Object.keys(picks).filter((key) => {
    const c = credits[key];
    const p = picks[key];
    return !hasFile(key) || !c || c.source !== p.source || c.id !== p.id || c.settings !== pickSettings(p);
  });
}
