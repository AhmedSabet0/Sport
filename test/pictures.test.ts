import { EQUIPMENT_CATALOG } from '../src/domain/catalog';
import { EQUIPMENT_CATEGORIES } from '../src/domain/types';
import { howToVideoUrl, imageSearchUrl } from '../src/lib/links';
import { PICTURE_KEYS, equipmentPicture, hasPicture } from '../src/ui/illustrations/equipment';

jest.mock('react-native', () => ({ Linking: { openURL: jest.fn() } }));

describe('equipment pictures', () => {
  it('has a drawing for every checklist machine and nothing extra', () => {
    const missing = EQUIPMENT_CATALOG.filter((i) => !hasPicture(i.key)).map((i) => i.key);
    expect(missing).toEqual([]);
    expect(PICTURE_KEYS.sort()).toEqual(EQUIPMENT_CATALOG.map((i) => i.key).sort());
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
