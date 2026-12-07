/**
 * Tiny SVG drawing kit for placard-style equipment pictures (viewBox 200 x 150, floor at y = 142).
 * Pure string building, no React, so the same pictures render in the app (SvgXml) and in tests.
 */
export type Pt = readonly [number, number];

export const INK = {
  floor: '#2A3545',
  frame: '#6B7A8F',
  frameDark: '#3C485A',
  pad: '#8796AB',
  stack: '#222C3A',
  stackLine: '#5F6E80',
  cable: '#B6C2D1',
  metal: '#C8D2DE',
  plate: '#556275',
  person: '#F1F5F9',
  personFar: '#8C9AAE',
  muscle: '#4ADE80',
  accent: '#60A5FA',
} as const;

const f = (n: number) => Math.round(n * 10) / 10;

export function line(a: Pt, b: Pt, w: number, color: string, extra = ''): string {
  return `<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"${extra}/>`;
}

export function poly(points: Pt[], w: number, color: string, fill = 'none', extra = ''): string {
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`).join(' ');
  return `<path d="${d}" stroke="${color}" stroke-width="${w}" fill="${fill}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
}

export function pathD(d: string, w: number, color: string, fill = 'none', extra = ''): string {
  return `<path d="${d}" stroke="${color}" stroke-width="${w}" fill="${fill}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
}

export function rect(x: number, y: number, w: number, h: number, fill: string, r = 2, stroke = '', sw = 0): string {
  const s = stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : '';
  return `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${r}" fill="${fill}"${s}/>`;
}

export function circle(c: Pt, r: number, fill: string, stroke = '', sw = 0): string {
  const s = stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : '';
  return `<circle cx="${f(c[0])}" cy="${f(c[1])}" r="${r}" fill="${fill}"${s}/>`;
}

export const tube = (a: Pt, b: Pt, w = 5) => line(a, b, w, INK.frame);
export const pad = (a: Pt, b: Pt, w = 10) => line(a, b, w, INK.pad);
export const bar = (a: Pt, b: Pt, w = 3.5) => line(a, b, w, INK.metal);
export const cable = (...points: Pt[]) => poly(points, 1.6, INK.cable);
export const floor = (x1 = 6, x2 = 194) => line([x1, 142], [x2, 142], 2, INK.floor);

/** Weight stack: plates with lines and a guide rod. */
export function stack(x: number, y: number, w: number, h: number): string {
  const parts = [rect(x, y, w, h, INK.stack, 2, INK.frame, 1.5)];
  for (let yy = y + 6; yy < y + h - 2; yy += 6) parts.push(line([x + 2, yy], [x + w - 2, yy], 1, INK.stackLine));
  parts.push(line([x + w / 2, y - 6], [x + w / 2, y + 2], 2, INK.metal));
  return parts.join('');
}

/** Plate seen face-on (round). */
export function plateFace(c: Pt, r: number): string {
  return circle(c, r, INK.plate, INK.frame, 2) + circle(c, Math.max(2, r * 0.18), INK.metal);
}

/** Plate seen edge-on (a tall rounded bar). */
export function plateEdge(c: Pt, h: number, w = 7): string {
  return rect(c[0] - w / 2, c[1] - h / 2, w, h, INK.plate, 2, INK.frame, 1);
}

export function pulley(c: Pt, r = 4.5): string {
  return circle(c, r, INK.frameDark, INK.metal, 1.6);
}

/** Small curved arrow in the accent colour showing the direction of movement. */
export function arrow(from: Pt, to: Pt, bend = 0): string {
  const mx = (from[0] + to[0]) / 2;
  const my = (from[1] + to[1]) / 2;
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const len = Math.hypot(dx, dy) || 1;
  const cx = mx - (dy / len) * bend;
  const cy = my + (dx / len) * bend;
  const tx = to[0] - cx;
  const ty = to[1] - cy;
  const tl = Math.hypot(tx, ty) || 1;
  const ux = tx / tl;
  const uy = ty / tl;
  const head: Pt[] = [
    [to[0] - ux * 7 - uy * 4, to[1] - uy * 7 + ux * 4],
    [to[0], to[1]],
    [to[0] - ux * 7 + uy * 4, to[1] - uy * 7 - ux * 4],
  ];
  return (
    pathD(`M${f(from[0])} ${f(from[1])} Q${f(cx)} ${f(cy)} ${f(to[0])} ${f(to[1])}`, 2.2, INK.accent, 'none', ' stroke-dasharray="1 0"') +
    poly(head, 2.2, INK.accent)
  );
}

export type Highlight = 'chest' | 'back' | 'abs' | 'glute' | 'shoulder' | 'upperArm' | 'forearm' | 'thigh' | 'shin';

export interface Pose {
  head: Pt;
  neck: Pt;
  hip: Pt;
  shoulder?: Pt;
  elbow: Pt;
  hand: Pt;
  knee: Pt;
  ankle: Pt;
  toe?: Pt;
  farElbow?: Pt;
  farHand?: Pt;
  farKnee?: Pt;
  farAnkle?: Pt;
  farToe?: Pt;
  /** 1 when the chest faces the right-hand side of the torso direction, -1 to flip (e.g. lying face down). */
  facing?: 1 | -1;
  hl?: Highlight[];
}

function unit(a: Pt, b: Pt): Pt {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = Math.hypot(dx, dy) || 1;
  return [dx / l, dy / l];
}

const add = (p: Pt, v: Pt, k = 1): Pt => [p[0] + v[0] * k, p[1] + v[1] * k];

/** Side-view person built from joint positions; highlighted parts are drawn in the muscle colour. */
export function person(p: Pose): string {
  const hl = new Set(p.hl ?? []);
  const col = (h: Highlight) => (hl.has(h) ? INK.muscle : INK.person);
  const sh = p.shoulder ?? ([p.neck[0], p.neck[1] + 4] as Pt);
  const d = unit(p.neck, p.hip);
  const facing = p.facing ?? 1;
  const n: Pt = [d[1] * facing, -d[0] * facing];
  const parts: string[] = [];
  const FAR = INK.personFar;
  if (p.farKnee && p.farAnkle) {
    parts.push(line(p.hip, p.farKnee, 11, FAR), line(p.farKnee, p.farAnkle, 9, FAR));
    if (p.farToe) parts.push(line(p.farAnkle, p.farToe, 6, FAR));
  }
  if (p.farElbow && p.farHand) parts.push(line(sh, p.farElbow, 8, FAR), line(p.farElbow, p.farHand, 7, FAR));
  parts.push(line(p.head, p.neck, 6, INK.person));
  parts.push(line(p.neck, p.hip, 17, INK.person));
  if (hl.has('chest')) parts.push(line(add(add(p.neck, d, 5), n, 4), add(add(p.neck, d, 17), n, 4), 9, INK.muscle));
  if (hl.has('abs')) parts.push(line(add(add(p.neck, d, 21), n, 4), add(add(p.neck, d, 36), n, 4), 8, INK.muscle));
  if (hl.has('back')) parts.push(line(add(add(p.neck, d, 5), n, -4), add(add(p.neck, d, 30), n, -4), 9, INK.muscle));
  parts.push(line(p.hip, p.knee, 12.5, col('thigh')), line(p.knee, p.ankle, 10, col('shin')));
  if (p.toe) parts.push(line(p.ankle, p.toe, 6.5, INK.person));
  if (hl.has('glute')) parts.push(circle(add(p.hip, n, -4), 6.5, INK.muscle));
  parts.push(circle(p.head, 9, INK.person));
  parts.push(line(sh, p.elbow, 9, col('upperArm')), line(p.elbow, p.hand, 7.5, col('forearm')));
  if (hl.has('shoulder')) parts.push(circle(sh, 6.5, INK.muscle));
  return parts.join('');
}

export type FrontHighlight = 'chest' | 'shoulders' | 'arms' | 'lats' | 'hips' | 'thighs' | 'abs';

export interface FrontPose {
  cx: number;
  headY: number;
  neckY: number;
  hipY: number;
  shoulderHalf?: number;
  hipHalf?: number;
  lElbow: Pt;
  lHand: Pt;
  rElbow: Pt;
  rHand: Pt;
  lKnee: Pt;
  lAnkle: Pt;
  rKnee: Pt;
  rAnkle: Pt;
  hl?: FrontHighlight[];
}

/** Front-view person (for machines whose movement is sideways). */
export function personFront(p: FrontPose): string {
  const hl = new Set(p.hl ?? []);
  const sh = p.shoulderHalf ?? 15;
  const hh = p.hipHalf ?? 9;
  const ls: Pt = [p.cx - sh, p.neckY + 5];
  const rs: Pt = [p.cx + sh, p.neckY + 5];
  const lh: Pt = [p.cx - hh + 3, p.hipY];
  const rh: Pt = [p.cx + hh - 3, p.hipY];
  const armColor = hl.has('arms') ? INK.muscle : INK.person;
  const legColor = hl.has('thighs') ? INK.muscle : INK.person;
  const parts: string[] = [];
  parts.push(line(lh, p.lKnee, 12, legColor), line(p.lKnee, p.lAnkle, 10, INK.person));
  parts.push(line(rh, p.rKnee, 12, legColor), line(p.rKnee, p.rAnkle, 10, INK.person));
  parts.push(
    poly(
      [
        [p.cx - sh, p.neckY + 3],
        [p.cx + sh, p.neckY + 3],
        [p.cx + hh, p.hipY],
        [p.cx - hh, p.hipY],
      ],
      7,
      INK.person,
      INK.person,
    ),
  );
  if (hl.has('chest')) {
    parts.push(line([p.cx - sh + 6, p.neckY + 11], [p.cx - 3, p.neckY + 11], 8, INK.muscle));
    parts.push(line([p.cx + 3, p.neckY + 11], [p.cx + sh - 6, p.neckY + 11], 8, INK.muscle));
  }
  if (hl.has('abs')) parts.push(line([p.cx, p.neckY + 22], [p.cx, p.hipY - 6], 8, INK.muscle));
  if (hl.has('lats')) {
    parts.push(line([p.cx - sh + 2, p.neckY + 12], [p.cx - hh - 1, p.hipY - 10], 6, INK.muscle));
    parts.push(line([p.cx + sh - 2, p.neckY + 12], [p.cx + hh + 1, p.hipY - 10], 6, INK.muscle));
  }
  if (hl.has('hips')) parts.push(circle([p.cx - hh - 2, p.hipY + 2], 6, INK.muscle), circle([p.cx + hh + 2, p.hipY + 2], 6, INK.muscle));
  parts.push(line([p.cx, p.headY], [p.cx, p.neckY + 2], 6, INK.person), circle([p.cx, p.headY], 9, INK.person));
  parts.push(line(ls, p.lElbow, 9, armColor), line(p.lElbow, p.lHand, 7.5, armColor));
  parts.push(line(rs, p.rElbow, 9, armColor), line(p.rElbow, p.rHand, 7.5, armColor));
  if (hl.has('shoulders')) parts.push(circle(ls, 6.5, INK.muscle), circle(rs, 6.5, INK.muscle));
  return parts.join('');
}

export function svg(...parts: string[]): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 150">${parts.join('')}</svg>`;
}
