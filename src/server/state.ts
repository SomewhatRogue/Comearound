/**
 * Server-side state. Everything here is authoritative and lives only on the server.
 */
import type { CalmStats } from './calm';
import type { CourseId, FieldDef, Pen } from '../shared/field';
import type { FieldScore, LeaderRow, Look, Mode, Phase, Posture, PrivateEvent } from '../shared/protocol';
import type { Rng } from '../shared/rng';
import type { Perk, Treat, Trick } from '../shared/treats';
import type { Fox } from './fox';
import type { Vehicle } from './traffic';

export interface BotBrain {
  /** Which side of the flock this bot covers (-1 left, 0 behind, 1 right). */
  flank: number;
  barkCd: number;
  /** Versus: some bots go and make trouble on the other side. */
  raider: boolean;
  /** Stuck detection: where we were, how long we've been wedged, and how long to circle the other way. */
  lastX: number;
  lastZ: number;
  stuckT: number;
  flipT: number;
  /** Pushing a group that isn't going anywhere: where it was, for how long, and a while at another angle. */
  groupX?: number;
  groupZ?: number;
  pinnedT?: number;
  angleT?: number;
  angle?: number;
  /** Seeing to Button, who got left behind. */
  fetching?: boolean;
  /** Off round the jumps to open the gate. */
  running?: boolean;
  /** Lying by the gate while the last few come in. */
  keeping?: boolean;
}

export interface Dog {
  id: string;
  token: string;
  look: Look;
  team: 0 | 1;
  x: number;
  z: number;
  dx: number;
  dz: number;
  rot: number;
  wantSprint: boolean;
  wantCrouch: boolean;
  posture: Posture;
  /** Seconds crouched and still: past a moment, the dog lies down and gives the sheep "eye". */
  stillFor: number;
  stamina: number;
  /** Out of breath: no sprinting until some is back. */
  winded: boolean;
  /** Seconds left frozen under the goat's stare. */
  frozen: number;
  barkCd: number;
  barks: number;
  /** Barks this field, for the calm-herding bonus. */
  fieldBarks: number;
  connected: boolean;
  leftAt: number;
  /** When its player was last heard from (every client says something at least every few seconds). */
  heardAt: number;
  spectator: boolean;
  bot: BotBrain | null;
  /** Scared by lightning: cowering, slow, for this many seconds. */
  cower: number;
  /** Test hook (AUTOPILOT): a human seat driven by the bot brain, so probes can watch a real run. */
  auto?: BotBrain | null;
  /** Lobby: running free at the practice flock, rather than standing in the pack's row. */
  practising: boolean;
  /** Hub: walking in from the gate to here (just joined); not steerable until it arrives. */
  arrive?: { x: number; z: number };
  /** Pats received (counts up, so every client can show hearts once per pat), and when this dog last gave one. */
  pets: number;
  petAt: number;
  /** How muddy the dog is, 0 to 1 (mud wallows quickly, wading slowly). Reset each field. */
  mud: number;
  /** Treats (treats.ts): powerups for this run; the one in hand and its goes; what it took at this rest;
   * seconds left of a squeak, a sausage, a roll; and how many it's used. */
  perks: Perk[];
  trick: Trick | null;
  uses: number;
  picked: Treat | null;
  offered: Treat[] | null;
  lureT: number;
  sausageT: number;
  rolledT: number;
  used: number;
  lastTrick: Trick | null;
}

export interface Sheep {
  id: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  rot: number;
  fear: number;
  /** A bark or bleat just went off nearby: keeps them galloping for a moment. */
  startle: number;
  team: 0 | 1 | null;
  /** Each sheep wanders toward its own idea of a nice patch of grass. */
  wx: number;
  wz: number;
  wanderT: number;
  /** Got out through a gap in the fence: gone for this field. */
  lost: boolean;
  /** Seconds spent up against a wall (the outer fence, a pen's outside, a low fence) while left alone. */
  wallT?: number;
  /** Named sheep (cast.ts): what she's up to and for how long, when she next sneaks off and where to,
   * how often her habit has shown, and her place in the order home. */
  mood?: number;
  quirkT?: number;
  planT?: number;
  gx?: number;
  gz?: number;
  deeds?: number;
  /** Pudding: seconds into this patch, and the patches she's had enough of (a bit each). */
  fed?: number;
  full?: number;
  /** Stared at: standing stock still for this long. */
  heldT?: number;
  order?: number;
}

export interface Goat {
  id: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  rot: number;
  mood: 'wander' | 'bleat' | 'coming' | 'stare' | 'flee' | 'stroll' | 'block' | 'escape' | 'charge';
  /** What it's up to next, and for how long. */
  plan: 'graze' | 'flock' | 'gate' | 'charge' | 'raid';
  /** Where a charge is headed (straight through the flock and out the other side). */
  cx: number;
  cz: number;
  planT: number;
  /** Pushed around by dogs recently: plans wait. */
  pushedT: number;
  target: string | null;
  timer: number;
  bleatIn: number;
  bleats: number;
  /** Seconds since a dog barked near it: the goat only really moves for barking. */
  annoy: number;
  /** The last dog to bark within earshot: the one the goat comes for. */
  lastBarker: string | null;
  stareCd: number;
  wx: number;
  wz: number;
}

export interface Room {
  phase: Phase;
  mode: Mode;
  clock: number;
  realClock: number;
  timeLeft: number;
  /** Seconds all sheep have been penned (finishes the field early when held). */
  /** Per team: how long every sheep has been in, and the time left when that first held (finished). */
  holdFor: [number, number];
  doneAt: [number | null, number | null];
  hostId: string | null;
  field: FieldDef;
  fieldIdx: number;
  fieldCount: number;
  /** This versus match's three fields. */
  versusFields: FieldDef[];
  dogs: Map<string, Dog>;
  sheep: Sheep[];
  goats: Goat[];
  /** Wind: the unit direction it blows toward, and strength 0..1 (gusts included). */
  wind: { x: number; z: number; s: number };
  course: CourseId;
  /** Challenge fields: pens whose gates are shut right now (their count is exactly right). */
  closedPens: Pen[];
  weather: { kind: 'clear' | 'rain' | 'storm' | 'snow' | 'mist'; flashes: number; nextFlash: number; fx: number; fz: number };
  fieldScores: FieldScore[][];
  leaderboard: LeaderRow[];
  /** Calm herding so far this field, per team (calm.ts). */
  calm: [CalmStats, CalmStats];
  /** Barks and bleats this tick, for the flock to react to. */
  noises: { kind: 'bark' | 'bleat' | 'thunder'; x: number; z: number; by: string | null; power?: number; /** How much further than usual it carries. */ far?: number }[];
  /** Tractors and vans on a long drive's roads, and the foxes outside its walls. */
  traffic: Vehicle[];
  foxes: Fox[];
  /** The gate across the way is shut, and how long the flock's stood at it (gate.ts). When a sheep last got swept off (river.ts). */
  shut: boolean;
  /** The Drove: at a rest, choosing treats; who's gone for good this run, and who the biscuit tin is bringing back; the basket's still out there. */
  resting: boolean;
  gone: number[];
  back: number[];
  basket: boolean;
  /** The Drove's last few seconds at the gate have been given out. */
  lastCall: boolean;
  waitT: number;
  sweptAt: number;
  /** The generated roads: which run of them this is (route.ts). */
  seed: number;
  /** The Drove: the sheep who set off on the next leg. Null: a fresh flock. */
  carry: number[] | null;
  rng: Rng;
  emit(dogId: string, ev: PrivateEvent): void;
}

export function activeDogs(room: Room): Dog[] {
  return [...room.dogs.values()].filter((d) => !d.spectator);
}

/** A line on everyone's screen. */
export function sayAll(room: Room, text: string): void {
  for (const d of room.dogs.values()) if (!d.bot) room.emit(d.id, { kind: 'toast', text });
}
