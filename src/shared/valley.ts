/**
 * The Long Drive: one connected valley instead of a list of small fields. The flock starts in a
 * hill farm's yard and has to reach the fold on the village green.
 *
 * South (+z) is home, north (-z) is town. The land you can walk is a corridor between two edges
 * (walls and hedges), each a line of [z, x] points from south to north, so it can narrow to a lane,
 * open into a meadow or bulge into a turnip patch. The rules, the bots, the map and the drawing all
 * read these same lines.
 */
import type { AgilityPiece } from './agility';
import type { Circle, FieldDef } from './field';

/** What sort of country: colours, trees, what grows (client/valley/lands.ts). */
export type Land = 'green' | 'harvest' | 'moor' | 'snow';
/** A road straight across. A tractor stops for anyone on it. A van doesn't. */
export interface RoadDef { z: number; w: number; kind: 'tractor' | 'van' }

/** Weather that comes down while the flock is between these, and clears once they're through. */
export interface Sky { hi: number; lo: number; kind: 'mist' | 'rain' | 'storm' }
/**
 * A shut gate across the way. Sheep have to wait at it. A dog runs the jumps in the strip down one
 * side (sheep can't follow), comes out beyond, and rings the bell: then it's open for good.
 */
export interface ShutGate {
  x: number; z: number; w: number;
  /** The strip: its middle, half its width, and where it starts and ends (south to north). */
  run: { x: number; half: number; from: number; to: number };
  bell: { x: number; z: number };
  gear: AgilityPiece[];
}

export interface DriveDef {
  land: Land;
  /** Picks the farm's and village's own look (0: the Long Drive's). */
  look: number;
  /** The farm you leave and the village you're bound for. */
  from: string;
  to: string;
  /** The Drove: what this leg adds, for the card before it. */
  fresh?: string;
  /** The Drove goes in waves: a rough stretch, then a quiet one. */
  mood?: 'quiet' | 'rough';
  skies?: Sky[];
  gate?: ShutGate;
  /** Walls inside the corridor, solid to everybody (either side of a shut gate). */
  walls?: Seg[];
  /** Somebody's picnic, left off the track: a treat for whichever dog finds it. */
  basket?: { x: number; z: number };
  /** The west and east edges: [z, x], z falling (south to north). */
  left: [number, number][];
  right: [number, number][];
  /** Where to take the flock next: [x, z], south to north. The last is just short of the fold. */
  way: [number, number][];
  /** How the land falls and climbs along the way: [z, height]. */
  profile: [number, number][];
  /** Good eating. Greedy sheep head for it. */
  tasty: Circle[];
  /** How long foxes stay away and vans wait: 1 as usual, less for sooner. */
  mercy?: number;
  roads: RoadDef[];
  /** Stretches with hedges rather than walls, and stretches through trees: [from z, down to z]. */
  hedged: [number, number][];
  woods: [number, number][];
  /** Where foxes lie up, outside the walls. */
  foxes: { x: number; z: number }[];
  /** The goat's patch: it leaves the flock alone until they come through. */
  goat: Circle;
  /** Places along the way, named on screen as the flock reaches them. */
  stages: { z: number; name: string; tip: string }[];
}

/** What a sheep is like. The habit is real: src/server/cast.ts makes them behave this way. */
export type Habit = 'leader' | 'bolter' | 'greedy' | 'loner' | 'lamb';
export interface CastSheep { id: number; name: string; habit: Habit; line: string }
/** The named sheep, by sheep id (the first five of the valley's flock). */
export const CAST: CastSheep[] = [
  { id: 1, name: 'Duchess', habit: 'leader', line: 'Has to be at the front. Will run to be at the front.' },
  { id: 2, name: 'Bolt', habit: 'bolter', line: 'Afraid of leaves, clouds and Tuesdays.' },
  { id: 3, name: 'Pudding', habit: 'greedy', line: 'Will stop for turnips. Will always stop for turnips.' },
  { id: 4, name: 'Trouble', habit: 'loner', line: 'Has seen the plan. Has a different plan.' },
  { id: 5, name: 'Button', habit: 'lamb', line: 'Thinks you are her mum.' },
];
/** Strays you find on the generated roads (route.ts). Each has one of the habits above, and looks it. */
export const STRAY_ID = 20;
export const STRAYS: Omit<CastSheep, 'id'>[] = [
  { name: 'Marigold', habit: 'greedy', line: 'Followed a smell. Still following it.' },
  { name: 'Gerald', habit: 'loner', line: 'Not lost. Exploring.' },
  { name: 'Flinch', habit: 'bolter', line: 'Heard a noise on Monday.' },
  { name: 'Biscuit', habit: 'greedy', line: 'Will travel for food.' },
  { name: 'Mabel', habit: 'loner', line: 'Left the last flock over a disagreement.' },
  { name: 'Dash', habit: 'bolter', line: 'Fast. Not always in the right direction.' },
  { name: 'Turnip', habit: 'greedy', line: 'Named after the incident.' },
  { name: 'Wanda', habit: 'loner', line: 'Wanders. It is right there in the name.' },
  { name: 'Twitch', habit: 'bolter', line: 'Has met a butterfly. Did not care for it.' },
  { name: 'Dumpling', habit: 'greedy', line: 'Round. Proud of it.' },
  { name: 'Norman', habit: 'loner', line: 'Prefers his own company, and says so.' },
  { name: 'Whisper', habit: 'bolter', line: 'Startled by her own bleat.' },
  { name: 'Clementine', habit: 'greedy', line: 'Ate the signpost. That is why she is lost.' },
  { name: 'Moss', habit: 'loner', line: 'Been stood here a while.' },
  { name: 'Pepper', habit: 'bolter', line: 'Gone before you finish saying her name.' },
  { name: 'Suet', habit: 'greedy', line: 'Thinks every field is lunch.' },
  { name: 'Hector', habit: 'loner', line: 'Taking the scenic route since spring.' },
  { name: 'Fidget', habit: 'bolter', line: 'Cannot be doing with standing still.' },
];
export const castOf = (id: number): CastSheep | undefined => CAST[id - 1] ?? (STRAYS[id - STRAY_ID] ? { id, ...STRAYS[id - STRAY_ID] } : undefined);

/** What a named sheep is up to, for the bubble over its head (SheepPub.mood). */
export const MOOD = { none: 0, racing: 1, bolting: 2, eating: 3, sneaking: 4, following: 5, waiting: 6, carried: 7, bumped: 8, swept: 9 } as const;

/** An edge's x at this z. */
function along(line: [number, number][], z: number): number {
  if (z >= line[0][0]) return line[0][1];
  for (let i = 1; i < line.length; i++) {
    const [z1, x1] = line[i];
    if (z < z1) continue;
    const [z0, x0] = line[i - 1];
    return x0 + ((x1 - x0) * (z0 - z)) / (z0 - z1 || 1);
  }
  return line[line.length - 1][1];
}
export const leftAt = (d: DriveDef, z: number) => along(d.left, z);
export const rightAt = (d: DriveDef, z: number) => along(d.right, z);

/** How far inside the corridor (x, z) is: metres to the nearer edge, negative outside it. */
export function inside(d: DriveDef, x: number, z: number): number {
  return Math.min(x - leftAt(d, z), rightAt(d, z) - x);
}

type Seg = { ax: number; az: number; bx: number; bz: number };
/** The shut gate itself, as a wall. */
export const gateSeg = (g: ShutGate): Seg => ({ ax: g.x - g.w / 2, az: g.z, bx: g.x + g.w / 2, bz: g.z });
const segCache = new WeakMap<DriveDef, Seg[]>();
/** Both edges as wall segments. */
export function edgeSegs(d: DriveDef): Seg[] {
  let s = segCache.get(d);
  if (!s) segCache.set(d, (s = [d.left, d.right].flatMap((l) => l.slice(1).map(([z, x], i) => ({ ax: l[i][1], az: l[i][0], bx: x, bz: z })))));
  return s;
}

/** The next place to take a group standing at this z (null once they're at the green). */
export function nextWay(d: DriveDef, z: number): { x: number; z: number } | null {
  const w = d.way.find(([, wz]) => wz < z - 2.5);
  return w ? { x: w[0], z: w[1] } : null;
}

/** The x of the track at this z (it runs through the waypoints), for drawing the path. */
export function trackAt(d: DriveDef, z: number): number {
  const w = d.way;
  if (z >= w[0][1]) return w[0][0];
  for (let i = 1; i < w.length; i++) {
    if (z < w[i][1]) continue;
    const t = (w[i - 1][1] - z) / (w[i - 1][1] - w[i][1] || 1);
    const s = t * t * (3 - 2 * t);
    return w[i - 1][0] + (w[i][0] - w[i - 1][0]) * s;
  }
  return w[w.length - 1][0];
}

export const VALLEY: FieldDef = {
  id: 'valley', name: 'The Long Drive', w: 66, d: 212, timeLimit: 330,
  pens: [{ x: 0, z: -92, w: 12, d: 9, gate: 's', gateW: 4.4, team: null }],
  obstacles: [
    // The yard.
    { kind: 'hay', x: -9.5, z: 98, r: 1.1 }, { kind: 'hay', x: -9.8, z: 95, r: 1.1 },
    // River meadow: a big oak, and a boulder or two.
    { kind: 'tree', x: -14, z: 12, r: 1.5 }, { kind: 'rock', x: 14, z: 14, r: 1.1 }, { kind: 'rock', x: -4, z: 5, r: 0.8 },
    // The wood: trees that have wandered into the lane.
    { kind: 'tree', x: 7.2, z: -35, r: 0.9 }, { kind: 'rock', x: 8.5, z: -43, r: 0.7 },
    // The green's old oak.
    { kind: 'tree', x: -10, z: -82, r: 1.5 },
  ],
  flocks: [{ x: 0, z: 92, n: 14, team: null }],
  goats: [{ x: -14, z: 3 }],
  streams: [{ pts: [[-150, -14], [-80, -8], [-46, -3], [-30, -6], [-16, -8], [-4, -6], [8, -6], [20, -4], [32, -7], [46, -5], [90, -9], [150, -3]], w: 4.6, bridges: [{ x: 8, z: -6, w: 4.6 }] }],
  mud: [{ x: -1.5, z: 33, r: 1.7 }],
  lowFences: [{ a: [-12, -20], b: [-5, -22], kind: 'log' }],
  starts: [{ x: 0, z: 101, team: 0 }, { x: -4, z: 100, team: 0 }, { x: 4, z: 100, team: 0 }, { x: -7, z: 102, team: 0 }, { x: 7, z: 102, team: 0 }, { x: 2, z: 103, team: 0 }],
  wind: { dir: -0.9, strength: 0.14, gusty: false },
  drive: {
    left: [[106, -12], [87, -12], [84, -3.6], [74, -6], [62, -10], [50, -11], [40, -13], [31, -15], [24, -25], [8, -29], [-10, -28], [-20, -20], [-28, -5], [-36, -2.5], [-46, -4], [-56, -3], [-64, -5], [-71, -16], [-80, -18], [-106, -18]],
    right: [[106, 13], [87, 13], [84, 3.6], [74, 4], [62, 1], [57, 1], [55, 14], [45, 15], [43, -1.5], [36, -0.5], [31, 4], [24, 20], [8, 26], [-10, 26], [-20, 18], [-28, 9], [-36, 9.5], [-46, 13], [-56, 9], [-64, 5], [-71, 14], [-80, 17], [-106, 17]],
    way: [[0, 96], [0, 83], [-1, 74], [-4.5, 62], [-5, 50], [-7, 40], [-5, 31], [2, 18], [7.5, 2], [8, -13], [3, -24], [4, -34], [4, -46], [3, -56], [0, -65], [0, -78]],
    profile: [[108, 8.4], [86, 8], [74, 6.8], [60, 4.9], [44, 2.9], [30, 1.1], [16, 0.35], [4, 0], [-16, 0], [-28, 0.8], [-42, 2.6], [-56, 3.6], [-70, 4.3], [-84, 4.5], [-108, 4.6]],
    tasty: [{ x: 8, z: 50, r: 4.2 }, { x: -18, z: 18, r: 2.4 }, { x: 11, z: -76, r: 2 }],
    land: 'green', look: 0, from: 'High Fold', to: 'Thistlewick', foxes: [],
    roads: [{ z: -50, w: 4, kind: 'tractor' }],
    hedged: [[25, -21]],
    woods: [[-20, -66]],
    goat: { x: -12, z: 8, r: 15 },
    basket: { x: 21, z: 2 },
    stages: [
      { z: 200, name: 'High Fold Farm', tip: 'Get behind the flock and walk them out of the yard' },
      { z: 80, name: 'Turnip Lane', tip: 'Keep Pudding moving' },
      { z: 28, name: 'River Meadow', tip: 'Get one over the bridge and the rest will follow' },
      { z: -24, name: 'Owl Wood', tip: 'Mind the tractor on the road' },
      { z: -68, name: 'Thistlewick Green', tip: 'Into the fold with them' },
    ],
  },
};
