/**
 * The lie and the colour of the valley. Heights are for the eye only (the rules play on the flat
 * plane): the farm sits up on the hill, the land falls to the river, climbs through the wood to the
 * village, and the hillsides rise beyond the walls. `walkAt` is where feet go (over the bridge),
 * `groundAt` is the land itself (under it).
 */
import * as THREE from 'three';
import { distToSeg, type FieldDef } from '../../shared/field';
import { inside, trackAt, type DriveDef } from '../../shared/valley';
import { LANDS } from './lands';

const fract = (v: number) => v - Math.floor(v);
const hash = (x: number, y: number) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
export function noise(x: number, y: number): number {
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  let [fx, fy] = [x - ix, y - iy];
  [fx, fy] = [fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)];
  const a = hash(ix, iy) + (hash(ix + 1, iy) - hash(ix, iy)) * fx;
  const b = hash(ix, iy + 1) + (hash(ix + 1, iy + 1) - hash(ix, iy + 1)) * fx;
  return a + (b - a) * fy;
}
const fbm = (x: number, y: number) => noise(x, y) * 0.55 + noise(x * 2.1 + 5, y * 2.1 + 9) * 0.3 + noise(x * 4.3 + 1, y * 4.3 + 3) * 0.15;
export const sat = (v: number) => Math.max(0, Math.min(1, v));
export const smooth = (a: number, b: number, v: number) => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** The profile along the valley, as a smooth curve through its points. */
function profileAt(p: [number, number][], z: number): number {
  if (z >= p[0][0]) return p[0][1];
  const n = p.length - 1;
  if (z <= p[n][0]) return p[n][1];
  let i = 0;
  while (z < p[i + 1][0]) i++;
  const slope = (k: number) => (k <= 0 || k >= n ? 0 : (p[k + 1][1] - p[k - 1][1]) / (p[k + 1][0] - p[k - 1][0]));
  const h = p[i + 1][0] - p[i][0];
  const t = (z - p[i][0]) / h;
  const [t2, t3] = [t * t, t * t * t];
  return (2 * t3 - 3 * t2 + 1) * p[i][1] + (t3 - 2 * t2 + t) * h * slope(i) + (-2 * t3 + 3 * t2) * p[i + 1][1] + (t3 - t2) * h * slope(i + 1);
}

export function riverDist(f: FieldDef, x: number, z: number): number {
  let best = Infinity;
  for (const s of f.streams ?? []) for (let i = 0; i < s.pts.length - 1; i++) best = Math.min(best, distToSeg(x, z, { ax: s.pts[i][0], az: s.pts[i][1], bx: s.pts[i + 1][0], bz: s.pts[i + 1][1] }) - s.w / 2);
  return best;
}

export const WATER_Y = -0.14;

/** How far to the nearest road's middle. */
export const roadDist = (d: DriveDef, z: number): number => {
  let best = 999;
  for (const q of d.roads) best = Math.min(best, Math.abs(z - q.z));
  return best;
};
/** Inside any of these stretches ([from z, down to z]), eased over `a` and `b` metres at the ends. */
const within = (bands: [number, number][], z: number, a: number, b: number, pad = 0): number => {
  let k = 0;
  for (const [hi, lo] of bands) if (z < hi + pad && z > lo - pad) k = Math.max(k, smooth(hi + pad, hi + pad - a, z) * smooth(lo - pad, lo - pad + b, z));
  return k;
};

export function groundAt(f: FieldDef, x: number, z: number): number {
  const d = f.drive as DriveDef;
  let h = profileAt(d.profile, z);
  const out = -inside(d, x, z);
  const rd = riverDist(f, x, z);
  const roadD = roadDist(d, z);
  const river = f.streams?.[0]?.bridges[0]?.z;
  // Soft swells underfoot, level by the river, the road and the fold.
  const pen = f.pens[0];
  const penD = Math.max(Math.abs(x - pen.x) - pen.w / 2, Math.abs(z - pen.z) - pen.d / 2);
  h += (fbm(x * 0.09, z * 0.09) - 0.5) * 0.9 * smooth(0.5, 6, rd) * smooth(1.5, 6, roadD) * smooth(0, 4, penD);
  // The hillsides, climbing away beyond the walls; low where the river comes through.
  if (out > 0) {
    const t = Math.max(0, out - 1.5);
    const big = 0.55 + 0.9 * noise(z * 0.021 + (x > 0 ? 40 : 0), x * 0.012);
    const gap = river === undefined ? 1 : 1 - 0.9 * Math.exp(-(((z - river) / 17) ** 2));
    const road = 0.55 + 0.45 * smooth(2, 14, roadD);
    const village = 0.35 + 0.65 * smooth(-66, -44, z);
    // Rounded shoulders: steep at first, easing over at the top.
    h += 27 * (1 - Math.exp(-(t * 0.1 + t * t * 0.0062) / 27)) * big * gap * road * village + (fbm(x * 0.05, z * 0.05) - 0.5) * Math.min(5, t * 0.2) * gap;
  }
  if (z < -128) h += Math.min(40, (-128 - z) * 0.16) * (0.6 + 0.8 * noise(x * 0.018, z * 0.018));
  if (z > 122) h += Math.min(18, (z - 122) * 0.3);
  // The river's bed and banks.
  if (rd < 2.2) h = h * smooth(-0.2, 2.2, rd) + (-0.62 + 0.36 * fordAt(f, x)) * (1 - smooth(-1.7, 0.5, rd));
  return h;
}

/** In line with a ford, where the river's bed comes up (0 to 1). */
export function fordAt(f: FieldDef, x: number): number {
  const b = f.streams?.[0]?.bridges[0];
  return b?.ford ? smooth(b.w / 2 + 1, b.w / 2 - 0.8, Math.abs(x - b.x)) : 0;
}

/** The hump of the stone bridge, over the water (null off the bridge). */
export function bridgeAt(f: FieldDef, x: number, z: number): number | null {
  const s = f.streams?.[0];
  const b = s?.bridges[0];
  if (!s || !b || b.ford || Math.abs(x - b.x) > b.w / 2 + 0.1) return null;
  const half = s.w / 2 + 2;
  const t = (z - b.z) / half;
  return Math.abs(t) > 1 ? null : 0.06 + 0.72 * Math.cos((t * Math.PI) / 2) ** 1.4;
}

export function walkAt(f: FieldDef, x: number, z: number): number {
  const g = groundAt(f, x, z);
  const b = bridgeAt(f, x, z);
  return b === null ? Math.max(g, -0.42) : Math.max(g, b);
}

const C = (h: string) => new THREE.Color(h);
const SHORE = C('#a89a72');
const BED = C('#5c6b58');
const MUD = C('#5c4530');
const SAND = C('#d3b98a');
/** How big the hillside fields are, and how far they're turned. */
export const FIELD = { w: 25, d: 19, a: 0.32 };
/** Which hillside field this is (whole numbers of u and v are its hedges). Each column is shifted, like bricks. */
export function quilt(x: number, z: number): { u: number; v: number } {
  const [c, s] = [Math.cos(FIELD.a), Math.sin(FIELD.a)];
  const u = (x * c + z * s) / FIELD.w + noise(z * 0.03, 3) * 0.5;
  return { u, v: (-x * s + z * c) / FIELD.d + fract(Math.floor(u) * 0.37) };
}
/** Back from the quilt to the ground. */
export function unquilt(u: number, v: number, col: number): [number, number] {
  const [c, s] = [Math.cos(FIELD.a), Math.sin(FIELD.a)];
  const q = (v - fract(col * 0.37)) * FIELD.d;
  let [x, z] = [0, 0];
  for (let i = 0; i < 5; i++) {
    const p = (u - noise(z * 0.03, 3) * 0.5) * FIELD.w;
    [x, z] = [p * c - q * s, p * s + q * c];
  }
  return [x, z];
}

export const turnipPatches = (d: DriveDef) => (d.look ? d.tasty : d.tasty.slice(0, 1));

const tmp = new THREE.Color();
/** The ground's colour here, and how much grass grows on it (0 bare to 1 long). */
export function groundLook(f: FieldDef, x: number, z: number, out: THREE.Color): number {
  const d = f.drive as DriveDef;
  const L = LANDS[d.land];
  const inn = inside(d, x, z);
  const n = fbm(x * 0.13, z * 0.13);
  const fine = noise(x * 1.3, z * 1.3);
  out.copy(L.meadow[0]).lerp(L.meadow[1], smooth(0.3, 0.65, n)).lerp(L.meadow[2], smooth(0.62, 0.85, noise(x * 0.06 + 9, z * 0.06)) * 0.7);
  let grass = 0.62 + 0.3 * n;
  // Longer by the walls, where nobody treads.
  grass += 0.35 * (1 - smooth(0.4, 2.4, Math.abs(inn)));
  if (inn < -3) {
    // Hillside fields: a quilt of slightly turned rectangles, hedged.
    const { u, v } = quilt(x, z);
    const cell = hash(Math.floor(u), Math.floor(v));
    const k = smooth(3, 7, -inn);
    tmp.copy(L.quilt[Math.floor(cell * L.quilt.length)]).multiplyScalar(0.92 + 0.16 * fine);
    // Some are cut in stripes.
    if (fract(cell * 7.3) > 0.55) tmp.multiplyScalar(0.94 + 0.12 * smooth(0.4, 0.6, fract((x * Math.cos(cell * 6) + z * Math.sin(cell * 6)) / 2.4)));
    tmp.lerp(L.fell, smooth(45, 90, -inn));
    out.lerp(tmp, k);
    grass = 0.75;
  }
  // Owl Wood: moss and shade.
  const wood = within(d.woods, z, 8, 10) * smooth(-14, -2, inn);
  out.lerp(L.moss, wood * 0.65);
  grass *= 1 - 0.35 * wood;
  // The farmyard: packed earth.
  const yard = smooth(82, 86, z) * smooth(109, 105, z) * smooth(0.2, 2, inn + n * 1.5);
  out.lerp(L.yard, yard * (0.7 + 0.3 * fine));
  grass *= 1 - yard * 0.96;
  // The drove track: two ruts and a grassy middle, fading where the meadow is wide.
  if (z < 90 && z > -84) {
    const td = Math.abs(x - trackAt(d, z)) + (noise(z * 0.35, x * 0.2) - 0.5) * 0.7;
    const worn = 1 - 0.45 * within(d.hedged, z, 12, 12, 1);
    const lane = (1 - smooth(1.2, 2.2, td)) * worn;
    const rut = (1 - smooth(0.15, 0.5, Math.abs(td - 0.95))) * worn;
    out.lerp(L.lane, lane * 0.75).lerp(L.rut, rut * 0.6);
    grass *= 1 - lane * 0.72;
    grass *= 1 - rut * 0.9;
  }
  // The farm road.
  const road = 1 - smooth(1.6, 2.3, roadDist(d, z) + (fine - 0.5) * 0.5);
  out.lerp(L.gravel, road * (0.8 + 0.2 * fine));
  grass *= 1 - road;
  // Turned soil under the turnips. (On the Long Drive only the first patch is turnips; the others are clover.)
  for (const t of turnipPatches(d)) {
    const far = Math.hypot(x - t.x, z - t.z);
    if (far > t.r + 2.4) continue;
    const soil = 1 - smooth(t.r + 0.2, t.r + 1.3, far + n);
    out.lerp(L.soil, soil * (0.65 + 0.35 * smooth(0.35, 0.65, fract(x * 0.9))));
    grass *= 1 - soil * 0.95;
  }
  for (const m of f.mud ?? []) {
    const k = 1 - smooth(m.r - 0.2, m.r + 0.8, Math.hypot(x - m.x, z - m.z) + (fine - 0.5) * 0.8);
    out.lerp(MUD, k);
    grass *= 1 - k;
  }
  // The fold's floor, trodden to straw.
  const p = f.pens[0];
  const pd = Math.max(Math.abs(x - p.x) - p.w / 2, Math.abs(z - p.z) - p.d / 2);
  const fold = 1 - smooth(-0.3, 0.5, pd);
  out.lerp(L.lane, fold * 0.8);
  grass *= 1 - fold * 0.92;
  // The strip of jumps beside a shut gate: sand, raked.
  const run = d.gate?.run;
  if (run && z < run.from + 1.5 && z > run.to - 1.5) {
    const k = (1 - smooth(run.half - 0.5, run.half, Math.abs(x - run.x))) * smooth(run.to - 1.2, run.to - 0.2, z) * smooth(run.from + 1.2, run.from + 0.2, z);
    out.lerp(SAND, k * 0.85);
    grass *= 1 - k * 0.95;
  }
  // River: shingle at the edge, weed on the bed.
  const rd = riverDist(f, x, z);
  if (rd < 2) {
    out.lerp(SHORE, (1 - smooth(0.2, 1.5, rd + fine * 0.6)) * 0.95);
    out.lerp(BED, (1 - smooth(-1.3, -0.1, rd)) * (1 - 0.85 * fordAt(f, x)));
    grass *= smooth(0.5, 1.7, rd + fine * 0.5);
  }
  out.multiplyScalar(0.94 + 0.12 * fine);
  return sat(grass * L.grass);
}
