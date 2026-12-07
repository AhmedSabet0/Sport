export type PictureScope = 'missing' | 'all' | 'keys' | 'replace-drawings';

export const PICTURE_SCOPES: PictureScope[] = ['missing', 'all', 'keys', 'replace-drawings'];

/**
 * Which machines get a new AI picture.
 * missing: no picture at all (no drawing, photo or AI picture) · replace-drawings: everything without an AI picture
 * · all: everything · keys: only those keys.
 */
export function selectPictureTargets<T extends { key: string }>(
  items: T[],
  files: string[],
  scope: PictureScope,
  keys: string[] = [],
): T[] {
  const stem = (suffix: string) => new Set(files.filter((f) => f.endsWith(suffix)).map((f) => f.slice(0, -suffix.length)));
  const ai = stem('.ai.jpg');
  const drawn = stem('.line.png');
  const photo = stem('.photo.jpg');
  switch (scope) {
    case 'keys': {
      const wanted = new Set(keys);
      return items.filter((i) => wanted.has(i.key));
    }
    case 'all':
      return items;
    case 'replace-drawings':
      return items.filter((i) => !ai.has(i.key));
    default:
      return items.filter((i) => !ai.has(i.key) && !drawn.has(i.key) && !photo.has(i.key));
  }
}
