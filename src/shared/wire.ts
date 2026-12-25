/**
 * A compact snapshot for playing over the artifact page's live room, where each player's shared
 * state must fit in 4 KB. Same PublicView in and out; numbers are rounded (positions to 5 cm,
 * angles to 0.01 rad) and records become arrays. The room's leaderboard is cut to the top 5.
 */
import type { CourseId } from './field';
import type { Breed } from './looks';
import { PERKS, TRICKS, packPerks, unpackPerks, type Treat, type Trick } from './treats';
import { packWear, unpackWear } from './wardrobe';
import type { DogPub, FieldScore, FoxPub, GoatPub, LeaderRow, Mode, Phase, Posture, PrivateView, PublicView } from './protocol';

const PHASES: Phase[] = ['lobby', 'intro', 'playing', 'fieldEnd', 'results'];
const MODES: Mode[] = ['trials', 'versus'];
const POSTURES: Posture[] = ['walk', 'sprint', 'crouch'];
const MOODS: GoatPub['mood'][] = ['wander', 'bleat', 'coming', 'stare', 'flee', 'stroll', 'block', 'escape', 'charge'];
const WEATHERS: PublicView['weather']['kind'][] = ['clear', 'rain', 'storm', 'snow', 'mist'];
const FX: DogPub['fx'][] = [null, 'lure', 'sausage', 'rolled'];
/** Every treat, for the three on offer. */
const ALL: Treat[] = [...PERKS, ...TRICKS, 'tin'];
const trick = (n: unknown): Trick | null => TRICKS[((n as number) || 0) - 1] ?? null;
const FOXES: FoxPub['mood'][] = ['hide', 'stalk', 'dash', 'drag', 'run'];

const q = (n: number) => Math.round(n * 20);
const uq = (n: number) => n / 20;
const a = (n: number) => Math.round(n * 100);
const ua = (n: number) => n / 100;
const team = (t: 0 | 1 | null) => (t === null ? -1 : t);
const unteam = (t: number): 0 | 1 | null => (t < 0 ? null : (t as 0 | 1));

export type WireView = {
  h: [number, number, string | null, string, number, number, number, CourseId];
  w: number[];
  we: number[];
  p: number[][];
  d: (string | number)[][];
  s: number[];
  g: (number | string | null)[][];
  fs: number[][][];
  lb: (string[] | number | string)[][];
  /** Traffic on a long drive's roads, and foxes. */
  tr?: number[][];
  fx?: number[][];
  /** The gate's still shut. */
  gt?: 1;
  /** The picnic basket's still out there. */
  bk?: 1;
};

export function encodeView(v: PublicView): WireView {
  return {
    h: [PHASES.indexOf(v.phase), MODES.indexOf(v.mode), v.hostId, v.fieldId, v.fieldIdx, v.fieldCount, v.timeLeft, v.course],
    w: [a(v.wind.x), a(v.wind.z), a(v.wind.s)],
    we: [WEATHERS.indexOf(v.weather.kind), v.weather.flashes, q(v.weather.fx), q(v.weather.fz)],
    p: v.pens.map((p) => [p.count, p.quota ?? -1, p.closed ? 1 : 0]),
    d: v.dogs.map((d) => [
      d.id, d.look.name, d.look.breed, d.look.coat, d.look.collar, d.look.eyes, d.team, q(d.x), q(d.z), a(d.rot), POSTURES.indexOf(d.posture),
      (d.down ? 1 : 0) | (d.frozen ? 2 : 0) | (d.cower ? 4 : 0) | (d.bot ? 8 : 0) | (d.connected ? 16 : 0) | (d.spectator ? 32 : 0) | (d.lineup ? 64 : 0) | (d.picked ? 128 : 0), d.barks, d.pets, d.look.build ?? 0, d.look.voice ?? 9, Math.round(d.mud * 20), d.look.fit ?? 0,
      packWear(d.look.wear), packPerks(d.perks), d.trick ? TRICKS.indexOf(d.trick) + 1 : 0, d.uses, FX.indexOf(d.fx), d.used, d.lastTrick ? TRICKS.indexOf(d.lastTrick) + 1 : 0,
    ]),
    s: v.sheep.flatMap((s) => [s.id, q(s.x), q(s.z), a(s.rot), Math.round(s.fear * 20), (team(s.team) + 1) | (s.penned ? 4 : 0) | (s.lost ? 8 : 0) | ((s.mood ?? 0) << 4) | (s.held ? 1024 : 0)]),
    g: v.goats.map((g) => [g.id, q(g.x), q(g.z), a(g.rot), MOODS.indexOf(g.mood), a(g.annoy), g.target, g.bleats, g.penned ? 1 : 0]),
    fs: v.fieldScores.map((f) => f.map((s) => [team(s.team), s.penned, s.total, s.timeBonus, s.calmBonus, s.goatBonus, s.lost, s.lostPenalty, s.score, s.cleanBonus, s.strays ?? 0, ...(s.roll ?? []).flatMap((r) => [r.id, r.order, r.count])])),
    ...(v.traffic ? { tr: v.traffic.map((t) => [t.kind === 'van' ? 1 : 0, q(t.z), q(t.x), t.dir, t.stopped ? 1 : 0, t.honks]) } : {}),
    ...(v.foxes ? { fx: v.foxes.map((f) => [f.id, q(f.x), q(f.z), a(f.rot), FOXES.indexOf(f.mood)]) } : {}),
    ...(v.shut ? { gt: 1 as const } : {}),
    ...(v.basket ? { bk: 1 as const } : {}),
    lb: v.leaderboard.slice(0, 5).map((r) => [r.names.map((n) => n.slice(0, 14)), r.score, MODES.indexOf(r.mode), r.course, r.when]),
  };
}

export function decodeView(w: WireView): PublicView {
  const sheep: PublicView['sheep'] = [];
  for (let i = 0; i + 5 < w.s.length; i += 6) {
    const f = w.s[i + 5];
    sheep.push({ id: w.s[i], x: uq(w.s[i + 1]), z: uq(w.s[i + 2]), rot: ua(w.s[i + 3]), fear: w.s[i + 4] / 20, team: unteam((f & 3) - 1), penned: !!(f & 4), lost: !!(f & 8), ...((f >> 4) & 63 ? { mood: (f >> 4) & 63 } : {}), ...(f & 1024 ? { held: true } : {}) });
  }
  return {
    phase: PHASES[w.h[0]] ?? 'lobby',
    mode: MODES[w.h[1]] ?? 'trials',
    hostId: w.h[2],
    fieldId: w.h[3],
    fieldIdx: w.h[4],
    fieldCount: w.h[5],
    timeLeft: w.h[6],
    course: w.h[7],
    wind: { x: ua(w.w[0]), z: ua(w.w[1]), s: ua(w.w[2]) },
    weather: { kind: WEATHERS[w.we[0]] ?? 'clear', flashes: w.we[1], fx: uq(w.we[2]), fz: uq(w.we[3]) },
    pens: w.p.map(([count, quota, closed]) => ({ count, quota: quota < 0 ? null : quota, closed: !!closed })),
    dogs: w.d.map((d): DogPub => {
      const f = d[11] as number;
      return {
        id: d[0] as string,
        look: { name: d[1] as string, breed: d[2] as Breed, coat: d[3] as string, collar: d[4] as string, eyes: d[5] as string, build: (d[14] as number) || 0, ...((d[15] as number) !== undefined && d[15] !== 9 ? { voice: d[15] as number } : {}), ...(d[17] ? { fit: d[17] as number } : {}), ...(d[18] ? { wear: unpackWear(d[18] as number) } : {}) },
        team: d[6] as 0 | 1, x: uq(d[7] as number), z: uq(d[8] as number), rot: ua(d[9] as number), posture: POSTURES[d[10] as number] ?? 'walk',
        down: !!(f & 1), frozen: !!(f & 2), cower: !!(f & 4), bot: !!(f & 8), connected: !!(f & 16), spectator: !!(f & 32), barks: d[12] as number,
        lineup: !!(f & 64), pets: (d[13] as number) || 0, mud: ((d[16] as number) || 0) / 20,
        perks: unpackPerks((d[19] as number) || 0), trick: trick(d[20]), uses: (d[21] as number) || 0, fx: FX[(d[22] as number) || 0] ?? null, used: (d[23] as number) || 0, lastTrick: trick(d[24]), picked: !!(f & 128),
      };
    }),
    sheep,
    goats: w.g.map((g): GoatPub => ({
      id: g[0] as number, x: uq(g[1] as number), z: uq(g[2] as number), rot: ua(g[3] as number), mood: MOODS[g[4] as number] ?? 'wander',
      annoy: ua(g[5] as number), target: g[6] as string | null, bleats: g[7] as number, penned: !!g[8],
    })),
    fieldScores: w.fs.map((f) => f.map((s): FieldScore => ({ team: unteam(s[0]), penned: s[1], total: s[2], timeBonus: s[3], calmBonus: s[4], goatBonus: s[5], lost: s[6], lostPenalty: s[7], score: s[8], cleanBonus: s[9] ?? 0, ...(s[10] ? { strays: s[10] } : {}), ...(s.length > 11 ? { roll: Array.from({ length: (s.length - 11) / 3 }, (_, i) => ({ id: s[11 + i * 3], order: s[12 + i * 3], count: s[13 + i * 3] })) } : {}) }))),
    ...(w.tr ? { traffic: w.tr.map((t) => ({ kind: t[0] ? 'van' as const : 'tractor' as const, z: uq(t[1]), x: uq(t[2]), dir: t[3] as 1 | -1, stopped: !!t[4], honks: t[5] })) } : {}),
    ...(w.fx ? { foxes: w.fx.map((f) => ({ id: f[0], x: uq(f[1]), z: uq(f[2]), rot: ua(f[3]), mood: FOXES[f[4]] ?? 'hide' })) } : {}),
    ...(w.gt ? { shut: true } : {}),
    ...(w.bk ? { basket: true } : {}),
    leaderboard: w.lb.map((r): LeaderRow => ({ names: r[0] as string[], score: r[1] as number, mode: MODES[r[2] as number] ?? 'trials', course: r[3] as CourseId, when: r[4] as number })),
  };
}

/** A friend's own half: their dog, stamina, bark ready, how much stamina they can hold, out of breath, and (at a rest) the treats on offer and the one they took. */
export type WireMe = [string, number, number, number, number, number[]?, number?];
export const encodeMe = (m: PrivateView): WireMe => [m.you, m.stamina, m.barkReady ? 1 : 0, m.staminaMax, m.winded ? 1 : 0, ...(m.offer ? [m.offer.map((t) => ALL.indexOf(t)), m.took ? ALL.indexOf(m.took) + 1 : 0] : [])] as WireMe;
export const decodeMe = (m: WireMe): PrivateView => ({ you: m[0], stamina: m[1], barkReady: !!m[2], staminaMax: m[3] || 100, winded: !!m[4], ...(m[5] ? { offer: m[5].map((i) => ALL[i]), ...(m[6] ? { took: ALL[m[6] - 1] } : {}) } : {}) });
