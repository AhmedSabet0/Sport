import { placeLabels } from '../src/domain/labelLayout';

describe('labels on the muscle picture', () => {
  const size = 340;
  const label = (id: string, spots: number[][]) => ({ id, spots, width: 100 });

  it('keeps labels inside the picture and apart from each other', () => {
    const many = Array.from({ length: 9 }, (_, i) => label(`p${i}`, i % 3 ? [[0.35, 0.5 + i * 0.01], [0.65, 0.5 + i * 0.01]] : [[0.5, 0.95]]));
    const placed = placeLabels(many, size);
    expect(placed).toHaveLength(9);
    for (const side of ['left', 'right']) {
      const ys = placed.filter((p) => p.side === side).map((p) => p.y).sort((a, b) => a - b);
      expect(ys[0]).toBeGreaterThanOrEqual(0);
      expect(ys[ys.length - 1] + 26).toBeLessThanOrEqual(size);
      for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(26);
    }
  });

  it('points to the side of the body the label is on', () => {
    const placed = placeLabels([label('a', [[0.3, 0.2], [0.7, 0.2]]), label('b', [[0.3, 0.4], [0.7, 0.4]]), label('c', [[0.2, 0.6]])], size);
    const by = Object.fromEntries(placed.map((p) => [p.id, p]));
    expect(by.c.side).toBe('left');
    for (const p of placed) expect(p.spot.x < size / 2).toBe(p.side === 'left');
  });

  it('never hides the point under its own label', () => {
    const [placed] = placeLabels([label('rear', [[0.2, 0.3], [0.8, 0.3]])], size);
    expect(placed.y + 26).toBeLessThan(placed.spot.y);
    expect(placed.from.y).toBe(placed.y + 26);
  });

  it('skips parts that cannot be seen', () => {
    expect(placeLabels([label('hidden', [])], size)).toEqual([]);
  });
});
