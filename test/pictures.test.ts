import { selectPictureTargets } from '../scripts/pictures-lib';
import { EQUIPMENT_CATALOG } from '../src/domain/catalog';
import { EQUIPMENT_CATEGORIES } from '../src/domain/types';
import { howToVideoUrl, imageSearchUrl } from '../src/lib/links';
import { PICTURE_KEYS, equipmentPicture, hasPicture } from '../src/ui/illustrations/equipment';
import { MACHINE_IMAGES } from '../src/ui/machineImages';

jest.mock('react-native', () => ({ Linking: { openURL: jest.fn() } }));

describe('equipment pictures', () => {
  it('only draws machines that exist, and every machine has at least a category picture', () => {
    const keys = new Set(EQUIPMENT_CATALOG.map((i) => i.key));
    expect(PICTURE_KEYS.filter((k) => !keys.has(k))).toEqual([]);
    expect(PICTURE_KEYS.length).toBeGreaterThanOrEqual(46);
    for (const item of EQUIPMENT_CATALOG) {
      expect(hasPicture(item.key) || equipmentPicture(null, item.category) !== null).toBe(true);
    }
  });

  it('produces clean, self-contained SVG markup', () => {
    for (const key of PICTURE_KEYS) {
      const xml = equipmentPicture(key)!;
      expect(xml.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 150">')).toBe(true);
      expect(xml.endsWith('</svg>')).toBe(true);
      expect(xml).not.toMatch(/NaN|undefined|Infinity/);
      const opened = (xml.match(/<(line|path|rect|circle)\b/g) ?? []).length;
      const closed = (xml.match(/\/>/g) ?? []).length;
      expect(closed).toBe(opened);
    }
  });

  it('falls back to a picture by category for equipment outside the checklist', () => {
    for (const category of EQUIPMENT_CATEGORIES) expect(equipmentPicture(null, category)).toContain('<svg');
    expect(equipmentPicture('not_a_key')).toBeNull();
    expect(equipmentPicture('leg_press', 'cardio')).toBe(equipmentPicture('leg_press'));
  });
});

describe('help links', () => {
  it('builds encoded search URLs', () => {
    expect(imageSearchUrl('Pec Deck / Rear Delt Fly gym')).toBe(
      'https://www.google.com/search?tbm=isch&q=Pec%20Deck%20%2F%20Rear%20Delt%20Fly%20gym',
    );
    expect(howToVideoUrl('Lat Pulldown')).toBe(
      'https://www.youtube.com/results?search_query=Lat%20Pulldown%20exercise%20proper%20form',
    );
  });
});

describe('bundled machine pictures', () => {
  it('only bundles pictures for real checklist machines', () => {
    const keys = new Set(EQUIPMENT_CATALOG.map((i) => i.key));
    expect(Object.keys(MACHINE_IMAGES).filter((k) => !keys.has(k))).toEqual([]);
    expect(Object.keys(MACHINE_IMAGES).length).toBeGreaterThanOrEqual(38);
  });

  it('picks which machines still need an AI picture', () => {
    const items = [{ key: 'a' }, { key: 'b' }, { key: 'c' }, { key: 'd' }];
    const files = ['a.line.png', 'b.ai.jpg', 'c.line.png', 'c.ai.jpg', 'request.json'];
    expect(selectPictureTargets(items, files, 'missing').map((i) => i.key)).toEqual(['d']);
    expect(selectPictureTargets(items, files, 'replace-drawings').map((i) => i.key)).toEqual(['a', 'd']);
    expect(selectPictureTargets(items, files, 'all')).toHaveLength(4);
    expect(selectPictureTargets(items, files, 'keys', ['c', 'zzz']).map((i) => i.key)).toEqual(['c']);
  });
});
