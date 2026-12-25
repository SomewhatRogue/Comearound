/**
 * Every message that crosses the wire. Herding has no secrets, so the public view is most of it;
 * the private view carries your own stamina and cooldowns.
 */
import type { CourseId } from './field';
import type { Breed } from './looks';
import type { Perk, Treat, Trick } from './treats';
import type { Feat, Wear } from './wardrobe';

export type Phase = 'lobby' | 'intro' | 'playing' | 'fieldEnd' | 'results';
export type Mode = 'trials' | 'versus';
export type Posture = 'walk' | 'sprint' | 'crouch';

/** `build`: -2 lean, -1 trim, 0 regular, 1 chunky, 2 chonk (missing means regular).
 * `voice`: the bark, -2 deep to 2 squeaky (missing means it follows the breed and build). */
export interface Look { name: string; breed: Breed; coat: string; collar: string; eyes: string; build?: number; voice?: number; /** How fit: a longer sprint (fitness.ts). */ fit?: number; /** What it's wearing (wardrobe.ts). */ wear?: Wear }

export type ClientMsg =
  | { t: 'hello'; token: string; look: Look }
  /** Movement plus posture; sent when any of it changes. */
  | { t: 'input'; dx: number; dz: number; sprint: boolean; crouch: boolean }
  | { t: 'bark' }
  /** Use the treat you're holding. */
  | { t: 'treat' }
  /** At a rest in The Drove: this one, please. */
  | { t: 'pick'; v: Treat }
  | { t: 'look'; look: Look }
  /** Lobby: run free at the practice flock (true), or go back and stand in the pack's row. */
  | { t: 'practise'; on: boolean }
  /** Lobby: give a dog a pat. */
  | { t: 'pet'; id: string }
  | { t: 'start'; mode: Mode; fillBots: boolean; course?: CourseId }
  | { t: 'toLobby' }
  /** Host only: skip the rest of this field. */
  | { t: 'endField' }
  /** Host only, mid-game: send the bot dogs home (just the people play on). */
  | { t: 'noBots' };

/** How many bot dogs fill in when they're on: trials make up three dogs, versus two a side (and even teams). */
export function botSeats(mode: Mode, humans: number): number {
  return mode === 'versus' ? Math.max(4, humans + (humans % 2)) - humans : Math.max(3, humans) - humans;
}

export interface DogPub {
  id: string;
  look: Look;
  team: 0 | 1;
  x: number;
  z: number;
  /** Facing, radians (atan2(dx, dz)). */
  rot: number;
  posture: Posture;
  /** Lying down (crouched and still): calms nearby sheep. */
  down: boolean;
  frozen: boolean;
  /** Cowering after a lightning strike. */
  cower: boolean;
  /** Increments on every bark, so clients can play one woof per bark. */
  barks: number;
  bot: boolean;
  connected: boolean;
  spectator: boolean;
  /** Lobby: standing in the pack's row (not practising). */
  lineup: boolean;
  /** Pats received: counts up, so each pat shows its hearts once. */
  pets: number;
  /** How muddy this dog is (0 clean to 1 caked), from mud wallows and wading. */
  mud: number;
  /** Treats: powerups for this run; the one to use and how many goes are left; what's working right now;
   * how many it's used (counts up) and which the last was; whether it's chosen, at a rest. */
  perks: Perk[];
  trick: Trick | null;
  uses: number;
  fx: 'lure' | 'sausage' | 'rolled' | null;
  used: number;
  lastTrick: Trick | null;
  picked: boolean;
}

export interface SheepPub {
  id: number;
  x: number;
  z: number;
  rot: number;
  /** 0 calm to 1 panicked: drives the wobble and the sweat drops. */
  fear: number;
  team: 0 | 1 | null;
  penned: boolean;
  /** Got out through a gap in the fence. */
  lost: boolean;
  /** Named sheep on the Long Drive: what she's up to (MOOD in valley.ts). */
  mood?: number;
  /** Standing stock still, stared at. */
  held?: boolean;
}

export interface GoatPub {
  id: number;
  x: number;
  z: number;
  rot: number;
  /** stroll: heading for the flock to make trouble; block: loitering in a gateway; escape: leaving a pen. */
  mood: 'wander' | 'bleat' | 'coming' | 'stare' | 'flee' | 'stroll' | 'block' | 'escape' | 'charge';
  /** 0 to 1: how close the goat is to coming over to stare someone down. */
  annoy: number;
  target: string | null;
  bleats: number;
  penned: boolean;
}

export interface FieldScore {
  team: 0 | 1 | null;
  penned: number;
  total: number;
  timeBonus: number;
  calmBonus: number;
  goatBonus: number;
  /** Sheep lost through gaps in the fence, and the points that cost. */
  lost: number;
  lostPenalty: number;
  /** Fields with mud or water: points for keeping the dogs clean. */
  cleanBonus: number;
  /** Strays found and brought home. */
  strays?: number;
  score: number;
  /** The Long Drive's roll call: each named sheep, her place in the order home (0: didn't make it), and how often her habit showed. */
  roll?: { id: number; order: number; count: number }[];
}

export interface LeaderRow { names: string[]; score: number; mode: Mode; course: CourseId; when: number }

export interface VehiclePub { kind: 'tractor' | 'van'; z: number; x: number; dir: 1 | -1; stopped: boolean; honks: number }
export interface FoxPub { id: number; x: number; z: number; rot: number; mood: 'hide' | 'stalk' | 'dash' | 'drag' | 'run' }

export interface PublicView {
  phase: Phase;
  mode: Mode;
  hostId: string | null;
  /** The field being played (or shown in the lobby): look it up with fieldById. */
  fieldId: string;
  /** Which field of the run this is (0-based) and how many fields this run has. */
  fieldIdx: number;
  fieldCount: number;
  timeLeft: number;
  dogs: DogPub[];
  sheep: SheepPub[];
  goats: GoatPub[];
  /** Per pen (same order as the field's pens): sheep inside, its quota (challenge fields), gate shut. */
  pens: { count: number; quota: number | null; closed: boolean }[];
  /** Which trials course this run is (gentle or tricky). */
  course: CourseId;
  /** The direction the wind blows toward (unit x, z) and its strength 0..1. */
  wind: { x: number; z: number; s: number };
  /** Weather, and a counter that ticks up on every lightning strike (with where it struck). */
  weather: { kind: 'clear' | 'rain' | 'storm' | 'snow' | 'mist'; flashes: number; fx: number; fz: number };
  /** What's on a long drive's roads: where, which way it's going, waiting for sheep, and honks so far. */
  traffic?: VehiclePub[];
  foxes?: FoxPub[];
  /** The gate across the way is still shut. */
  shut?: boolean;
  /** Nobody's found the picnic basket yet. */
  basket?: boolean;
  /** Scores per field so far this run; filled in as each field ends. */
  fieldScores: FieldScore[][];
  /** Best runs in this room (and, for solo, this browser keeps its own). */
  leaderboard: LeaderRow[];
}

export interface PrivateView {
  you: string;
  stamina: number;
  /** How much this dog can hold. */
  staminaMax: number;
  /** Ran right out: no sprinting until some breath is back. */
  winded: boolean;
  barkReady: boolean;
  /** At a rest in The Drove: the three on offer to you, and which you took. */
  offer?: Treat[];
  took?: Treat;
}

export type PrivateEvent =
  | { kind: 'naughty'; words: string }
  | { kind: 'toast'; text: string }
  | { kind: 'pop'; amount: number; label: string }
  /** Something of yours worth counting toward the wardrobe (bones.ts). */
  | { kind: 'feat'; what: Feat }
  /** You've found a treat. */
  | { kind: 'got'; treat: Trick };

export type ServerMsg =
  | { t: 'state'; pub: PublicView; me: PrivateView }
  | { t: 'event'; ev: PrivateEvent };
