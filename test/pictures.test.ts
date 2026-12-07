import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { selectPictureTargets } from '../scripts/pictures-lib';
import {
  cleanCreator,
  commonsLicense,
  openverseLicense,
  parsePicks,
  pickSettings,
  picksToFetch,
  stripHtml,
  type PhotoCreditRecord,
} from '../scripts/photos-lib';
import { EQUIPMENT_CATALOG, isCatalogKey } from '../src/domain/catalog';
import { exerciseImageQuery, howToVideoUrl, imageSearchUrl, machineImageQuery } from '../src/lib/links';
import { MACHINE_IMAGES } from '../src/ui/machineImages';
import { SCROLL_TO_FIRST_IMAGE, isImageSearchPage } from '../src/ui/WebImages';

jest.mock('react-native', () => ({ Linking: { openURL: jest.fn() } }));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn() }));
jest.mock('react-native-webview', () => ({ WebView: () => null }));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);

const MACHINES = join(__dirname, '..', 'assets', 'machines');

describe('help links', () => {
  it('builds encoded search URLs', () => {
    expect(imageSearchUrl('Pec Deck / Rear Delt Fly gym')).toBe(
      'https://www.google.com/search?tbm=isch&q=Pec%20Deck%20%2F%20Rear%20Delt%20Fly%20gym',
    );
    expect(howToVideoUrl('Lat Pulldown')).toBe(
      'https://www.youtube.com/results?search_query=Lat%20Pulldown%20exercise%20proper%20form',
    );
    expect(machineImageQuery('Leg Press')).toBe('Leg Press gym machine');
    expect(machineImageQuery('Ab Crunch Machine')).toBe('Ab Crunch Machine gym');
    expect(exerciseImageQuery('Hip Thrust')).toBe('Hip Thrust exercise');
  });
});

describe('live web photos', () => {
  it('keeps the image search inside the box and sends other pages to the browser', () => {
    expect(isImageSearchPage('https://www.google.com/search?tbm=isch&q=x')).toBe(true);
    expect(isImageSearchPage('https://www.google.com.eg/search?q=x&udm=2')).toBe(true);
    expect(isImageSearchPage('https://consent.google.com/ml?continue=x')).toBe(true);
    expect(isImageSearchPage('https://encrypted-tbn0.gstatic.com/images?q=tbn:x')).toBe(true);
    expect(isImageSearchPage('about:blank')).toBe(true);
    expect(isImageSearchPage('https://www.example-gym-shop.com/pendulum-squat')).toBe(false);
    expect(isImageSearchPage('https://google.com.evil.example/phish')).toBe(false);
    expect(isImageSearchPage('http://www.google.com/search?q=x')).toBe(false);
  });

  it('only scrolls the page', () => {
    expect(SCROLL_TO_FIRST_IMAGE).toContain('window.scrollTo');
    expect(SCROLL_TO_FIRST_IMAGE.trim().endsWith('true;')).toBe(true);
    expect(SCROLL_TO_FIRST_IMAGE).not.toMatch(/innerHTML|remove\(|style\.|createElement|fetch\(|postMessage/);
  });
});

describe('bundled machine pictures', () => {
  it('only bundles pictures for real checklist machines', () => {
    const keys = new Set(EQUIPMENT_CATALOG.map((i) => i.key));
    expect(Object.keys(MACHINE_IMAGES).filter((k) => !keys.has(k))).toEqual([]);
    expect(Object.keys(MACHINE_IMAGES).length).toBeGreaterThanOrEqual(38);
  });

  it('credits every web photo, and every picked photo is in the app', () => {
    for (const [key, image] of Object.entries(MACHINE_IMAGES)) {
      if (image.kind !== 'photo') continue;
      expect(image.credit?.creator).toBeTruthy();
      expect(image.credit?.license).toMatch(/^(CC0 1\.0|Public domain|CC BY(-SA)?( \d\.\d)?)$/);
      expect(image.credit?.sourceUrl).toMatch(/^https:\/\//);
      expect(existsSync(join(MACHINES, `${key}.photo.jpg`))).toBe(true);
    }
    const picksFile = join(MACHINES, 'photos.json');
    if (existsSync(picksFile)) {
      const picks = parsePicks(JSON.parse(readFileSync(picksFile, 'utf8')), isCatalogKey);
      for (const key of Object.keys(picks)) {
        if (existsSync(join(MACHINES, `${key}.photo.jpg`))) expect(MACHINE_IMAGES[key]).toBeDefined();
      }
    }
  });

  it('picks which machines still need an AI picture', () => {
    const items = [{ key: 'a' }, { key: 'b' }, { key: 'c' }, { key: 'd' }, { key: 'e' }];
    const files = ['a.line.png', 'b.ai.jpg', 'c.line.png', 'c.ai.jpg', 'e.photo.jpg', 'request.json'];
    expect(selectPictureTargets(items, files, 'missing').map((i) => i.key)).toEqual(['d']);
    expect(selectPictureTargets(items, files, 'replace-drawings').map((i) => i.key)).toEqual(['a', 'd', 'e']);
    expect(selectPictureTargets(items, files, 'all')).toHaveLength(5);
    expect(selectPictureTargets(items, files, 'keys', ['c', 'zzz']).map((i) => i.key)).toEqual(['c']);
  });
});

describe('web photo licenses and credits', () => {
  it('accepts only licenses that allow shipping a cropped copy with credit', () => {
    expect(openverseLicense('by', '2.0')).toBe('CC BY 2.0');
    expect(openverseLicense('by-sa', '4.0')).toBe('CC BY-SA 4.0');
    expect(openverseLicense('cc0', '1.0')).toBe('CC0 1.0');
    expect(openverseLicense('pdm', '1.0')).toBe('Public domain');
    for (const code of ['by-nc', 'by-nd', 'by-nc-sa', 'by-nc-nd', 'sampling+', '', null]) expect(openverseLicense(code, '2.0')).toBeNull();

    expect(commonsLicense('CC BY-SA 4.0')).toBe('CC BY-SA 4.0');
    expect(commonsLicense('CC BY 2.0')).toBe('CC BY 2.0');
    expect(commonsLicense('CC-BY-SA-3.0')).toBe('CC BY-SA 3.0');
    expect(commonsLicense('CC0')).toBe('CC0 1.0');
    expect(commonsLicense('Public domain')).toBe('Public domain');
    for (const name of ['CC BY-NC-SA 2.0', 'CC BY-ND 4.0', 'GFDL', 'Copyrighted free use', '', undefined]) {
      expect(commonsLicense(name)).toBeNull();
    }
  });

  it('turns Commons HTML into a short credit', () => {
    expect(stripHtml('<a href="//commons.wikimedia.org/wiki/User:X" title="User:X">X&amp;Y</a>')).toBe('X&Y');
    expect(cleanCreator('<span>Photo by Jane Doe</span>')).toBe('Jane Doe');
    expect(cleanCreator('photo taken by KMJ')).toBe('KMJ');
    expect(cleanCreator('No machine-readable author provided. GeorgeStepanek assumed (based on copyright claims).')).toBe('GeorgeStepanek');
    expect(cleanCreator('Kiet Le ( photos · photo sets )')).toBe('Kiet Le');
    expect(cleanCreator(cleanCreator('Kiet Le ( photos · photo sets )'))).toBe('Kiet Le');
    expect(cleanCreator('')).toBe('Unknown author');
    expect(cleanCreator('a'.repeat(80))).toHaveLength(48);
  });

  it('validates picks and only refetches what changed', () => {
    const isKey = (k: string) => ['kettlebells', 'sled'].includes(k);
    const picks = parsePicks(
      { picks: { kettlebells: { source: 'commons', id: 'File:Kettlebells.jpg' }, sled: { source: 'openverse', id: 'abc', fit: 'contain' } } },
      isKey,
    );
    expect(picks.sled).toEqual({ source: 'openverse', id: 'abc', fit: 'contain' });
    expect(() => parsePicks({ picks: { nope: { source: 'commons', id: 'File:x.jpg' } } }, isKey)).toThrow(/not a machine/);
    expect(() => parsePicks({ picks: { sled: { source: 'google', id: 'x' } } }, isKey)).toThrow(/source/);
    expect(() => parsePicks({ picks: { sled: { source: 'commons', id: 'x.jpg' } } }, isKey)).toThrow(/File:/);
    expect(() => parsePicks({ picks: { sled: { source: 'openverse', id: 'x', pad: 'white' } } }, isKey)).toThrow(/pad/);
    expect(parsePicks({ picks: { sled: { source: 'openverse', id: 'x', fit: 'contain', pad: '#ffffff' } } }, isKey).sled.pad).toBe('#ffffff');
    expect(() => parsePicks({}, isKey)).toThrow(/picks/);

    const credits: Record<string, PhotoCreditRecord> = {
      kettlebells: {
        source: 'commons',
        id: 'File:Kettlebells.jpg',
        settings: pickSettings(picks.kettlebells),
        creator: 'A',
        license: 'CC0 1.0',
        sourceUrl: 'https://x',
      },
      sled: { source: 'openverse', id: 'old', settings: pickSettings(picks.sled), creator: 'B', license: 'CC BY 2.0', sourceUrl: 'https://y' },
    };
    expect(picksToFetch(picks, credits, () => true)).toEqual(['sled']);
    expect(picksToFetch(picks, credits, (k) => k !== 'kettlebells')).toEqual(['kettlebells', 'sled']);
    // Changing only the crop settings downloads the photo again.
    expect(picksToFetch({ ...picks, kettlebells: { ...picks.kettlebells, fit: 'contain' } }, credits, () => true)).toEqual([
      'kettlebells',
      'sled',
    ]);
  });
});
