export interface LabelInput {
  id: string;
  /** Points it may point at, as fractions of the picture (one or two). */
  spots: readonly (readonly number[])[];
  /** Estimated width of the label in pixels. */
  width: number;
}

export interface PlacedLabel {
  id: string;
  side: 'left' | 'right';
  /** Top left corner of the label. */
  x: number;
  y: number;
  /** Where its line starts and ends, in pixels. */
  from: { x: number; y: number };
  spot: { x: number; y: number };
}

/**
 * Puts labels along the left and right edge of a square picture, each beside the point it names, without overlaps.
 * A part that is visible on both sides of the body goes where there is room, then to the emptier side.
 */
export function placeLabels(labels: LabelInput[], size: number, height = 26, gap = 6, margin = 8): PlacedLabel[] {
  const sides: Record<'left' | 'right', { label: LabelInput; spot: { x: number; y: number } }[]> = { left: [], right: [] };
  const sorted = labels.filter((l) => l.spots.length > 0).sort((a, b) => a.spots.length - b.spots.length || a.spots[0][1] - b.spots[0][1]);
  for (const label of sorted) {
    const [first] = label.spots;
    const last = label.spots[label.spots.length - 1];
    // Points in the middle of the picture, and parts seen on both sides of the body, can be reached from both sides.
    const free = label.spots.length > 1 || (first[0] > 0.4 && first[0] < 0.6);
    const room = { left: first[0] * size - margin - label.width - 6, right: size - margin - label.width - 6 - last[0] * size };
    const side = !free
      ? first[0] < 0.5 ? 'left' : 'right'
      : room.left > 0 !== room.right > 0
        ? room.left > 0 ? 'left' : 'right'
        : sides.left.length <= sides.right.length ? 'left' : 'right';
    const point = side === 'left' ? first : last;
    sides[side].push({ label, spot: { x: point[0] * size, y: point[1] * size } });
  }
  const placed: PlacedLabel[] = [];
  for (const side of ['left', 'right'] as const) {
    const column = sides[side].sort((a, b) => a.spot.y - b.spot.y);
    // A label must not lie on top of the point it names: then it moves above it.
    const covers = column.map(({ label, spot }) => (side === 'left' ? spot.x < margin + label.width + 6 : spot.x > size - margin - label.width - 6));
    const y = column.map((c, i) => (covers[i] ? c.spot.y - height - 14 : c.spot.y - height / 2));
    // The next label starts below the point of a label that moved up, so that point stays visible too.
    for (let i = 0; i < y.length; i++) y[i] = Math.max(y[i], i ? Math.max(y[i - 1] + height + gap, covers[i - 1] ? column[i - 1].spot.y + 10 : 0) : margin);
    for (let i = y.length - 1; i >= 0; i--) y[i] = Math.min(y[i], i === y.length - 1 ? size - margin - height : y[i + 1] - height - gap);
    column.forEach(({ label, spot }, i) => {
      const x = side === 'left' ? margin : size - margin - label.width;
      const from = covers[i]
        ? { x: Math.min(Math.max(spot.x, x + 8), x + label.width - 8), y: y[i] + height / 2 < spot.y ? y[i] + height : y[i] }
        : { x: side === 'left' ? x + label.width : x, y: y[i] + height / 2 };
      placed.push({ id: label.id, side, x, y: y[i], from, spot });
    });
  }
  return placed;
}
