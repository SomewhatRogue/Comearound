/**
 * Roads made fresh from a seed: the harvest, moor and snow drives, and The Drove, which never ends.
 * A leg is one stretch from a farmyard to a village green, the same size as the Long Drive's valley,
 * so everything that plays or draws that valley plays and draws these. Its id says how to build it
 * (`leg:drove:4821:3`), so every player's game makes the identical road and only the id is sent.
 */
import type { FieldDef, LowFence, Obstacle, Stream } from './field';
import { course as agility } from './agility';
import { Rng } from './rng';
import { STRAYS, STRAY_ID, trackAt, inside, leftAt, rightAt, type DriveDef, type Land, type RoadDef } from './valley';

export type RouteKind = 'harvest' | 'moor' | 'snow' | 'drove';
export const isRoute = (c: string): c is RouteKind => c === 'harvest' || c === 'moor' || c === 'snow' || c === 'drove';
export const legId = (kind: RouteKind, seed: number, n: number): string => `leg:${kind}:${seed}:${n}`;
export function parseLeg(id: string): { kind: RouteKind; seed: number; n: number } | null {
  const [tag, kind, seed, n] = id.split(':');
  return tag === 'leg' && isRoute(kind) ? { kind, seed: Number(seed) || 1, n: Math.max(0, Number(n) || 0) } : null;
}

/** The things a road can throw at you. */
export type Trouble = 'river' | 'current' | 'fox' | 'gate' | 'tractor' | 'mud' | 'goat' | 'van' | 'rain' | 'mist' | 'foxes' | 'brambles' | 'storm';
/**
 * The Drove goes in waves of five legs: three that build, a rough one, then a quiet one. The first
 * wave is always the same. After that, what turns up next is different every run, one new thing a leg.
 */
const WAVE = 5;
const FIRST: (Trouble | null)[] = [null, 'river', 'fox', 'storm'];
const LATER: Trouble[] = ['gate', 'current', 'van', 'mist', 'goat', 'tractor', 'mud', 'brambles', 'foxes', 'rain'];
export const waveOf = (n: number): 'quiet' | 'rough' | undefined => (n % WAVE === WAVE - 1 ? 'quiet' : n % WAVE === WAVE - 2 ? 'rough' : undefined);
/** Legs so far that weren't quiet ones. */
const busy = (n: number): number => n - Math.floor((n + 1) / WAVE);
export const SAY_NEW: Record<Trouble, string> = {
  river: 'A river. Get one over the bridge and the rest follow.',
  current: 'No bridge, just a ford, and the river is in a hurry. Cross high and keep them moving.',
  gate: 'A shut gate. Leave the sheep, run the jumps round the side and ring the bell.',
  mist: 'Mist. You will not see far, and neither will they.',
  fox: 'A fox. It wants whoever is furthest from a dog. Bark, or run at it.',
  tractor: 'A tractor. It stops for sheep, and complains.',
  goat: 'A goat, with opinions.',
  van: 'The post van. It does not stop. Look both ways.',
  mud: 'Bogs. Slow going for everyone.',
  rain: 'Rain, for a stretch. Wet sheep are jumpy sheep.',
  brambles: 'Brambles. One touch and they bolt.',
  foxes: 'Foxes, plural. They split up.',
  storm: 'A storm coming over. Lightning, and everybody panics, dogs included.',
};
const TOWNS = ['Thistlewick', 'Cold Ashby', 'Nether Wallop', 'Crumbleholme', 'Little Snoring', 'Upper Dabble', 'Muckleford', 'Penny Hassock', 'Wetwang', 'Great Fettling', 'Buttermere', 'Hobthrush', 'Sheepwash', 'Low Row', 'Nobottle', 'Barley Mow', 'Giggleswick', 'Far Sawrey', 'Pity Me', 'Blubberhouses'];
const NAMES = {
  lane: ['Nettle Lane', 'Long Rigg', 'Packhorse Way', 'Dod Lane', 'Cuckoo Lane', 'Hollin Gate', 'The Narrows', 'Tinker Lane'],
  meadow: ['Lark Meadow', 'Far Pasture', 'Clover Bottom', 'Goose Green', 'Broad Ing', 'Buttercup Field', 'Hay Close', 'Ten Acre'],
  wood: ['Rook Wood', 'Hag Wood', 'Pinner Wood', 'Badger Wood', 'Brock Holt', 'Foxglove Wood'],
  river: ['Trout Beck', 'Withy Water', 'Otter Water', 'Mill Water', 'Kelda Beck'],
  gate: ['Tollgate', 'Latch Farm', 'Bell Gate', 'Stile End', 'Hob Gate'],
};

type Kind = 'lane' | 'meadow' | 'wood' | 'river' | 'gate';
interface Part { kind: Kind; hi: number; lo: number; x: number; w: number }

const hash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** How many sheep the next gate wants through before it opens (The Drove): one more each time. */
export const needFor = (n: number): number => {
  // A quiet leg asks for no more than the one before it.
  const i = busy(waveOf(n) === 'quiet' ? n - 1 : n);
  return Math.min(DROVE_MAX - 1, 5 + i + Math.floor(i / 4));
};
/** The further you get, the less time there is and the sooner everything comes back at you (1, down to about a third). */
export const mercy = (n: number): number => Math.max(0.35, 1 - n * 0.045);
/** The Drove sets off with this many, and no more than this many are ever on the road. */
export const DROVE_START = 12;
export const DROVE_MAX = 26;

const LAND_ORDER: Land[] = ['green', 'harvest', 'moor', 'snow'];

/** What this leg has on it. */
export function troublesOf(kind: RouteKind, seed: number, n: number): { set: Set<Trouble>; fresh: Trouble | null; much: number } {
  if (kind === 'harvest') return { set: new Set(['tractor', 'mud', 'goat', 'gate']), fresh: null, much: 3 };
  if (kind === 'moor') return { set: new Set(['river', 'current', 'fox', 'goat', 'mud', 'mist']), fresh: null, much: 3 };
  if (kind === 'snow') return { set: new Set(['fox', 'van', 'river', 'mist']), fresh: null, much: 3 };
  const wave = waveOf(n);
  if (wave === 'quiet') return { set: new Set(), fresh: null, much: 1 };
  const order = [...FIRST, ...new Rng(hash(`order${seed}`)).shuffle([...LATER])];
  const i = busy(n);
  const rng = new Rng(hash(`trouble${seed}:${n}`));
  const fresh = order[i] ?? null;
  const set = new Set<Trouble>();
  // What you've met so far comes back: a little of it after a rest, nearly all of it on a rough leg.
  const p = wave === 'rough' ? 0.9 : Math.min(0.8, 0.3 + 0.13 * (n % WAVE) + n * 0.012);
  for (const t of order.slice(0, i)) if (t && rng.next() < p) set.add(t);
  if (fresh) set.add(fresh);
  if (set.has('current')) set.add('river');
  // One sort of weather at a time, the newest or the worst.
  const sky = (['storm', 'mist', 'rain'] as const).filter((q) => set.has(q));
  const keep = sky.find((q) => q === fresh) ?? sky[Math.floor(rng.next() * sky.length)];
  for (const q of sky) if (q !== keep) set.delete(q);
  return { set, fresh, much: n };
}

function townsFor(seed: number, n: number): [string, string] {
  const all = new Rng(hash(`towns${seed}`)).shuffle([...TOWNS]);
  return [all[n % all.length], all[(n + 1) % all.length]];
}

const cache = new Map<string, FieldDef>();
export function legField(id: string): FieldDef | null {
  const had = cache.get(id);
  if (had) return had;
  const p = parseLeg(id);
  if (!p) return null;
  const f = build(id, p.kind, p.seed, p.n);
  cache.set(id, f);
  if (cache.size > 8) cache.delete(cache.keys().next().value!);
  return f;
}

function build(id: string, kind: RouteKind, seed: number, n: number): FieldDef {
  const rng = new Rng(hash(id));
  const { set, fresh, much } = troublesOf(kind, seed, n);
  const wave = kind === 'drove' ? waveOf(n) : undefined;
  const land: Land = kind === 'drove' ? LAND_ORDER[Math.floor(n / 2 + (seed % 4)) % 4] : kind;

  // The way: a string of lanes, meadows and woods between the yard and the green.
  const kinds: Kind[] = ['lane'];
  const roads = (set.has('tractor') ? (kind === 'harvest' ? 2 : 1) : 0) + (set.has('van') ? 1 + Number(much >= 9) : 0);
  if (set.has('river')) kinds.push('river');
  if (set.has('gate')) kinds.push('gate');
  while (kinds.length < 5) kinds.push(rng.pick(land === 'moor' ? ['meadow', 'meadow', 'lane'] : land === 'harvest' ? ['meadow', 'lane', 'meadow', 'wood'] : ['meadow', 'lane', 'wood']) as Kind);
  // The first and last stay lanes, so the yard and the green each have a proper gateway.
  const mid = rng.shuffle(kinds.slice(1));
  const order: Kind[] = ['lane', ...mid, 'lane'];
  for (let i = 1; i < order.length - 1; i++) if (order[i] === 'lane' && order[i - 1] === 'lane') order[i] = 'meadow';
  const share = order.map((k, i) => (i === 0 ? 0.55 : i === order.length - 1 ? 0.6 : k === 'river' ? 1.45 : k === 'gate' ? 1.75 : k === 'lane' ? 0.8 : k === 'wood' ? 1.15 : 1.2) * rng.range(0.9, 1.1));
  const total = share.reduce((a, b) => a + b, 0);
  const parts: Part[] = [];
  let z = 83;
  let x = 0;
  order.forEach((k, i) => {
    const len = (share[i] / total) * 148;
    const last = i === order.length - 1;
    x = i === 0 ? 0 : last ? rng.range(-2.5, 2.5) : Math.max(-10, Math.min(10, x + rng.range(4, 10) * (x > 3 ? -1 : x < -3 ? 1 : rng.next() < 0.5 ? -1 : 1)));
    const w = k === 'lane' ? rng.range(8, 10.5) : k === 'wood' ? rng.range(10, 14) : k === 'river' ? rng.range(32, 42) : k === 'gate' ? 24 : rng.range(22, 36);
    parts.push({ kind: k, hi: z, lo: (z -= len), x, w });
  });

  // Edges and the middle line, eased from one part to the next.
  const left: [number, number][] = [[106, -12], [87, -12], [84, -3.6]];
  const right: [number, number][] = [[106, 13], [87, 13], [84, 3.6]];
  const way: [number, number][] = [[0, 96], [0, 83]];
  for (const p of parts) {
    const len = p.hi - p.lo;
    const jog = () => (p.w > 16 ? rng.range(-2.5, 2.5) : rng.range(-0.8, 0.8));
    const clampE = (v: number) => Math.max(-30, Math.min(30, v));
    if (p.kind === 'gate') {
      // Dead straight either side, so the strip down one side of it is a proper run.
      const mid = (p.hi + p.lo) / 2;
      const cx = Math.max(-17, Math.min(17, p.x));
      p.x = cx;
      for (const at of [mid + 12, mid, mid - 12]) {
        left.push([at, cx - 12]);
        right.push([at, cx + 12]);
      }
      continue;
    }
    // Never tighter than a flock can get through.
    for (const t of len > 26 ? [0.2, 0.5, 0.8] : [0.24, 0.76]) {
      const at = p.hi - len * t;
      const l = clampE(p.x - p.w / 2 + jog());
      left.push([at, l]);
      right.push([at, Math.max(l + 7.6, clampE(p.x + p.w / 2 + jog()))]);
    }
    way.push([p.x + rng.range(-1, 1), p.hi - len * 0.25], [p.x + rng.range(-1, 1), p.hi - len * 0.75]);
  }
  left.push([-65, -5], [-71, -16], [-80, -18], [-106, -18]);
  right.push([-65, 5], [-71, 14], [-80, 17], [-106, 17]);
  way.push([0, -65], [0, -78]);

  const hedged = parts.filter((p) => p.kind === 'meadow' || p.kind === 'river').map((p): [number, number] => [p.hi - 1, p.lo + 1]);
  const woods = parts.filter((p) => p.kind === 'wood').map((p): [number, number] => [p.hi + 1, p.lo - 1]);
  const drive: DriveDef = { land, look: hash(id) % 100000, left, right, way, profile: [], tasty: [], roads: [], hedged, woods, foxes: [], goat: { x: 0, z: 0, r: 0 }, stages: [], from: townsFor(seed, n)[0], to: townsFor(seed, n)[1] };

  // The river, across its own meadow, with one bridge.
  const streams: Stream[] = [];
  const wet = parts.find((p) => p.kind === 'river');
  let riverZ = -999;
  if (wet) {
    riverZ = (wet.hi + wet.lo) / 2;
    const flow = set.has('current') ? (rng.next() < 0.5 ? -1 : 1) * Math.min(1.9, 1.4 + much * 0.03) : 0;
    // A ford sits upstream, with room below it to be washed up in.
    const bx = trackAt(drive, riverZ) + (flow ? -Math.sign(flow) * rng.range(4, 8) : rng.range(-7, 7));
    const pts: [number, number][] = [-150, -80, -46, -30, -16].map((px) => [px + bx * 0.2, riverZ + rng.range(-2.6, 2.6)]);
    pts.push([bx - 11, riverZ], [bx + 11, riverZ]);
    for (const px of [32, 46, 90, 150]) pts.push([Math.max(px, bx + 18), riverZ + rng.range(-2.6, 2.6)]);
    pts.sort((a, b) => a[0] - b[0]);
    streams.push({ pts, w: 4.6, bridges: [{ x: bx, z: riverZ, w: flow ? 12 : 4.8, ...(flow ? { ford: true } : {}) }], ...(flow ? { current: flow } : {}) });
    // The track goes by the bridge.
    const near = way.findIndex((p) => p[1] < riverZ + 8);
    way.splice(near, way.filter((p) => Math.abs(p[1] - riverZ) < 8).length, [bx, riverZ + 8], [bx, riverZ - 7]);
  }

  // The shut gate: a wall across, a gate in it, and a strip of jumps down one side.
  const shut = parts.find((p) => p.kind === 'gate');
  let gateZ = -999;
  const lowFences: LowFence[] = [];
  if (shut) {
    gateZ = (shut.hi + shut.lo) / 2;
    const s = rng.next() < 0.5 ? -1 : 1;
    const half = 2.2;
    const runX = shut.x + s * (12 - half);
    const wallX = shut.x + s * (12 - half * 2);
    const gx = shut.x - s * half;
    const w = 5;
    const [from, to] = [gateZ + 10.5, gateZ - 10.5];
    const across = (a: number, b: number, z: number): { ax: number; az: number; bx: number; bz: number } => ({ ax: Math.min(a, b), az: z, bx: Math.max(a, b), bz: z });
    drive.walls = [across(shut.x - s * 12, gx - (s * w) / 2, gateZ), across(gx + (s * w) / 2, wallX, gateZ), { ax: wallX, az: from, bx: wallX, bz: to }];
    // The run, south to north: over a wall, over a log, through the tunnel, the tyre, a hurdle, and out.
    const north = -Math.PI / 2;
    const { agility: gear, lowFences: own } = agility([{ kind: 'tunnel', x: runX, z: gateZ + 1.6, dir: north }, { kind: 'tire', x: runX, z: gateZ - 3.4, dir: north }, { kind: 'hurdle', x: runX, z: gateZ - 7, dir: north }]);
    const [l, r] = [runX - half, runX + half];
    const row = (z: number, kind: LowFence['kind'], a = l, b = r): LowFence => ({ a: [a, z], b: [b, z], kind });
    lowFences.push(row(from, 'stones'), row(gateZ + 7, 'log'), ...own,
      // Beside the tunnel's mouth, slanting in, so you're guided through rather than stuck beside it.
      { a: [l, gateZ + 5], b: [runX - 0.62, gateZ + 3.3], kind: 'edge' }, { a: [r, gateZ + 5], b: [runX + 0.62, gateZ + 3.3], kind: 'edge' },
      row(gateZ - 3.4, 'fence', l, runX - 0.62), row(gateZ - 3.4, 'fence', runX + 0.62, r), row(gateZ - 7, 'fence', l, runX - 0.78), row(gateZ - 7, 'fence', runX + 0.78, r), row(to, 'fence'));
    drive.gate = { x: gx, z: gateZ, w, run: { x: runX, half, from, to }, bell: { x: gx + s * (w / 2 + 1.1), z: gateZ - 1.1 }, gear };
    const near = way.findIndex((p) => p[1] < gateZ + 9);
    way.splice(near, way.filter((p) => Math.abs(p[1] - gateZ) < 9).length, [gx, gateZ + 7], [gx, gateZ - 6]);
  }

  // Roads: straight across a lane or a wood, well away from the river and each other.
  const spots = rng.shuffle(parts.filter((p, i) => i > 0 && p.kind !== 'river' && p.kind !== 'gate').map((p) => (p.hi + p.lo) / 2 + rng.range(-2, 2))).filter((q) => q > -56 && q < 66 && Math.abs(q - riverZ) > 16 && Math.abs(q - gateZ) > 17);
  const vans = set.has('van') ? 1 + Number(much >= 9) : 0;
  for (const q of spots) {
    if (drive.roads.length >= roads) break;
    if (drive.roads.some((r) => Math.abs(r.z - q) < 20)) continue;
    drive.roads.push({ z: q, w: 4, kind: drive.roads.length < vans ? 'van' : 'tractor' } satisfies RoadDef);
  }
  const roadD = (q: number) => Math.min(99, ...drive.roads.map((r) => Math.abs(r.z - q)));

  // Somewhere to put a thing: inside the walls, off the track, clear of water, roads and each other.
  const taken: { x: number; z: number; r: number }[] = [];
  const spot = (r: number, o: { off?: number; wide?: boolean; edge?: number; from?: number; to?: number } = {}): { x: number; z: number } | null => {
    for (let i = 0; i < 60; i++) {
      const pz = rng.range(o.to ?? -60, o.from ?? 72);
      const [l, rr] = [leftAt(drive, pz), rightAt(drive, pz)];
      if (o.wide && rr - l < 17) continue;
      const m = o.edge ?? r + 1;
      const px = rng.range(l + m, rr - m);
      if (Math.abs(px - trackAt(drive, pz)) < (o.off ?? 2.4) + r || roadD(pz) < 5 + r || Math.abs(pz - riverZ) < 6 + r || Math.abs(pz - gateZ) < 13 + r || inside(drive, px, pz) < m - 0.4) continue;
      if (taken.some((t) => Math.hypot(t.x - px, t.z - pz) < t.r + r + 2.2)) continue;
      taken.push({ x: px, z: pz, r });
      return { x: px, z: pz };
    }
    return null;
  };
  const some = (k: number, make: () => void) => { for (let i = 0; i < k; i++) make(); };

  // Good eating: more of it at harvest, none left in the snow.
  some(land === 'snow' ? 0 : wave === 'quiet' ? 2 : land === 'harvest' ? 4 : 1 + Math.min(2, Math.floor(much / 3)), () => {
    const r = rng.range(2, 3.6);
    const s = spot(r, { off: 0.6, wide: true });
    if (s) drive.tasty.push({ ...s, r });
  });
  const obstacles: Obstacle[] = [{ kind: 'hay', x: -9.5, z: 98, r: 1.1 }, { kind: 'hay', x: -9.8, z: 95, r: 1.1 }];
  if (rng.next() < 0.7) obstacles.push({ kind: 'tree', x: rng.next() < 0.5 ? -11 : 11, z: -82, r: 1.5 });
  some(3 + Math.min(4, Math.floor(much / 2)) + (land === 'moor' ? 3 : 0), () => {
    const r = rng.range(0.7, 1.2);
    const s = spot(r);
    if (s) obstacles.push({ kind: land === 'harvest' && rng.next() < 0.6 ? 'hay' : 'rock', ...s, r });
  });
  for (const w of woods) some(2, () => {
    const s = spot(0.9, { from: w[0] - 2, to: w[1] + 2, off: 1.6 });
    if (s) obstacles.push({ kind: 'tree', ...s, r: 0.9 });
  });
  some(land === 'moor' ? 0 : 1, () => {
    const s = spot(1.5, { wide: true, off: 4 });
    if (s) obstacles.push({ kind: 'tree', ...s, r: 1.5 });
  });
  if (set.has('brambles')) some(2 + Math.min(3, Math.floor((much - 7) / 2)), () => {
    const s = spot(1.2, { off: 2.8 });
    if (s) obstacles.push({ kind: 'bramble', ...s, r: 1.2 });
  });
  some(1 + Math.min(3, Math.floor(much / 2)), () => {
    const s = spot(2.6, { wide: true, off: 0.8 });
    if (!s) return;
    const a = rng.range(-0.5, 0.5);
    lowFences.push({ a: [s.x - Math.cos(a) * 2.6, s.z - Math.sin(a) * 2.6], b: [s.x + Math.cos(a) * 2.6, s.z + Math.sin(a) * 2.6], kind: rng.pick(['log', 'stones', 'fence'] as const) });
  });
  const mud: { x: number; z: number; r: number }[] = [];
  if (set.has('mud')) some(2 + Math.min(3, Math.floor(much / 4)), () => {
    const r = rng.range(1.6, 2.7);
    const s = spot(r, { off: -1.4 });
    if (s) mud.push({ ...s, r });
  });
  const goats: { x: number; z: number }[] = [];
  if (set.has('goat')) {
    const s = spot(1, { wide: true, off: 5 }) ?? spot(1);
    if (s) {
      goats.push(s);
      drive.goat = { ...s, r: 14 };
    }
  }
  // Foxes watch from outside the walls, halfway along or further.
  if (set.has('fox') || set.has('foxes')) some(set.has('foxes') ? Math.min(4, 2 + Math.floor((much - 9) / 3)) : 1, () => {
    const pz = rng.range(-48, 50);
    if (Math.abs(pz - riverZ) < 9 || roadD(pz) < 8 || drive.foxes.some((q) => Math.abs(q.z - pz) < 18)) return;
    const side = rng.next() < 0.5 ? -1 : 1;
    drive.foxes.push({ x: side < 0 ? leftAt(drive, pz) - 7 : rightAt(drive, pz) + 7, z: pz });
  });
  // One of them likes a shut gate: a flock with nowhere to go, and a dog busy elsewhere.
  if (drive.gate && drive.foxes.length) {
    const s = Math.sign(drive.gate.x - drive.gate.run.x);
    drive.foxes[0] = { x: drive.gate.x + s * 17, z: gateZ + 7 };
  }
  if (!drive.foxes.length && (set.has('fox') || set.has('foxes'))) drive.foxes.push({ x: leftAt(drive, 34) - 7, z: 34 });

  // Strays: waiting well off the track for somebody to come and find them.
  const names = new Rng(hash(`strays${seed}`)).shuffle(STRAYS.map((_, i) => STRAY_ID + i));
  // Three to a leg, five on a quiet one.
  const first = kind === 'drove' ? n * 3 + 2 * Math.floor(n / WAVE) : 0;
  const strays: FieldDef['flocks'] = [];
  some(wave === 'quiet' ? 5 : kind === 'drove' ? 2 + Number(rng.next() < 0.5) : 2, () => {
    const s = spot(0.8, { off: 5.5, wide: true, edge: 1.4 }) ?? spot(0.8, { off: 2.6, edge: 1.2 });
    const who = first + strays.length;
    if (s) strays.push({ ...s, n: 1, team: null, ids: [who < names.length ? names[who] : STRAY_ID + STRAYS.length + who], stray: true });
  });

  // A picnic basket, somewhere off the track. (Its own dice, so what else is on the road doesn't move.)
  const dice = new Rng(hash(`basket${id}`));
  for (let i = 0; i < 80 && !drive.basket; i++) {
    const pz = dice.range(-58, 66);
    const px = dice.range(leftAt(drive, pz) + 1.6, rightAt(drive, pz) - 1.6);
    const clear = Math.abs(px - trackAt(drive, pz)) > 5 && roadD(pz) > 6 && Math.abs(pz - riverZ) > 7 && Math.abs(pz - gateZ) > 14 && inside(drive, px, pz) > 1.3;
    if (clear && !taken.some((t) => Math.hypot(t.x - px, t.z - pz) < t.r + 1.6)) drive.basket = { x: px, z: pz };
  }

  // Weather that comes over for part of the way: a storm later on, mist wherever it likes.
  const sky = (['storm', 'mist', 'rain'] as const).find((q) => set.has(q));
  if (sky) {
    const len = Math.min(95, 52 + much * 2.4) * rng.range(0.9, 1.1);
    const hi = rng.range(Math.min(62, len - 60), 62);
    drive.skies = [{ hi, lo: hi - len, kind: sky }];
  }

  // The lie of the land: down to the river if there is one, gently up and down if not.
  const tops = land === 'moor' ? [3, 9] : [1.5, 6.5];
  const profile: [number, number][] = [[108, rng.range(5, 8)]];
  profile.push([86, profile[0][1] - 0.3]);
  for (const p of parts) profile.push([(p.hi + p.lo) / 2, p === wet ? 0 : rng.range(tops[0], tops[1])]);
  if (wet) {
    const i = profile.findIndex((q) => q[0] === riverZ);
    profile.splice(i, 1, [riverZ + 9, 0.05], [riverZ - 9, 0.05]);
  }
  const end = rng.range(3.5, 5.5);
  profile.push([-70, end - 0.2], [-84, end], [-108, end + 0.1]);
  profile.sort((a, b) => b[0] - a[0]);
  // No cliffs.
  for (let i = 1; i < profile.length; i++) {
    const most = Math.abs(profile[i - 1][0] - profile[i][0]) * 0.22;
    if (profile[i][1] !== 0.05) profile[i][1] = Math.max(profile[i - 1][1] - most, Math.min(profile[i - 1][1] + most, profile[i][1]));
  }
  for (let i = profile.length - 2; i >= 0; i--) {
    const most = Math.abs(profile[i + 1][0] - profile[i][0]) * 0.22;
    if (profile[i][1] !== 0.05) profile[i][1] = Math.max(0.05, Math.min(profile[i + 1][1] + most, profile[i][1]));
  }
  drive.profile = profile;

  // Names on the way.
  drive.stages.push({ z: 200, name: `${drive.from} Farm`, tip: kind === 'drove' && n === 0 ? 'As far as you can, with as many as you can' : wave === 'quiet' ? 'A quiet one. Look about for strays' : wave === 'rough' ? 'This one is rough. Keep them close' : `On to ${drive.to}` });
  const used = new Set<string>();
  parts.forEach((p, i) => {
    if (i === order.length - 1) return;
    const name = rng.shuffle([...NAMES[p.kind]]).find((q) => !used.has(q))!;
    used.add(name);
    const has = (list: { z: number }[]) => list.some((q) => q.z < p.hi && q.z > p.lo);
    const road = drive.roads.find((q) => q.z < p.hi && q.z > p.lo);
    const tip = p.kind === 'gate' ? 'The gate is shut. Somebody has to go round' : p.kind === 'river' && streams[0]?.current ? 'Cross high up, and do not dawdle' : p.kind === 'river' ? 'Get one over the bridge and the rest will follow' : road?.kind === 'van' ? 'The post van does not stop. Look both ways' : road ? 'Mind the tractor' : has(drive.foxes) ? 'Something is watching from the wall' : has(mud) ? 'Boggy underfoot' : has(drive.tasty) ? 'Keep Pudding moving' : has(strays) ? 'Somebody is lost round here' : p.kind === 'wood' ? 'Keep them together under the trees' : 'Steady as you go';
    drive.stages.push({ z: p.hi - 2, name, tip });
  });
  drive.stages.push({ z: -66, name: `${drive.to} Green`, tip: 'Into the fold with them' });

  const [title, limit] = kind === 'drove' ? [`${drive.from} to ${drive.to}`, Math.round(320 - Math.min(95, n * 6) + (set.has('gate') ? 25 : 0) + (set.has('current') ? 20 : 0))] : [ROUTE_NAMES[kind], 330];
  return {
    id, name: title, w: 66, d: 212, timeLimit: limit,
    pens: [{ x: 0, z: -92, w: 12, d: 9, gate: 's', gateW: 4.6, team: null }],
    obstacles, flocks: [{ x: 0, z: 92, n: kind === 'drove' ? DROVE_START : 14, team: null }, ...strays], goats, streams, mud, lowFences,
    starts: [{ x: 0, z: 101, team: 0 }, { x: -4, z: 100, team: 0 }, { x: 4, z: 100, team: 0 }, { x: -7, z: 102, team: 0 }, { x: 7, z: 102, team: 0 }, { x: 2, z: 103, team: 0 }],
    wind: { dir: rng.range(-3, 3), strength: wave === 'quiet' || set.has('mist') ? 0.12 : land === 'moor' ? 0.42 : set.has('rain') || set.has('storm') ? 0.4 : 0.15, gusty: land === 'moor' },
    ...(land === 'snow' ? { weather: 'snow' as const } : {}),
    drive: { ...drive, mercy: kind === 'drove' ? mercy(n) : 0.85, ...(fresh ? { fresh: SAY_NEW[fresh] } : {}), ...(wave ? { mood: wave } : {}) },
  };
}

export const ROUTE_NAMES: Record<RouteKind, string> = { harvest: 'Harvest Road', moor: 'Heather Moor', snow: 'The Snow Road', drove: 'The Drove' };
