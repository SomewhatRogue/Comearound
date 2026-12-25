/**
 * Runs: Co-op Trials (three fields, scores add up, best runs go on the leaderboard) and Versus
 * (two teams, one field, own-colour sheep only count in your own pen).
 * Each field: a 3-second intro, play until every sheep is penned and held (or time runs out),
 * then a score card. Score = penned sheep + time left (only if you penned them all) + calm
 * herding (a settled flock, soft feet, few barks: calm.ts) + the goat, if you managed to pen it.
 */
import { COURSES, VERSUS_POOL, fieldById, inPen, type FieldDef } from '../shared/field';
import { startGate } from './gate';
import { DROVE_MAX, isRoute, legId, needFor } from '../shared/route';
import type { FieldScore, Mode } from '../shared/protocol';
import { HAZARD, SCORE } from '../shared/tuning';
import { staminaOf } from './dogs';
import { MOOD } from '../shared/valley';
import { isPenned, spawnFlock } from './flock';
import { goatPenned, makeGoats } from './goat';
import { startWind } from './wind';
import { noteArrivals, rollCall } from './cast';
import { startFoxes } from './fox';
import { startTraffic } from './traffic';
import { layBasket, startRest, startTreats, tickRest } from './treats';
import { startWeather } from './weather';
import { activeDogs, sayAll, type Room } from './state';
import { calmScore, freshCalm, sampleCalm } from './calm';

/** The intro: long enough for the camera tour (pen, sheep, your dog). */
export const INTRO_SEC = 6;
export const CARD_SEC = 6;
/** Between legs of The Drove: long enough to choose a treat (it ends early once everybody has), and to build the next road on a slow phone. */
export const REST_SEC = 18;
/** Extra seconds when time runs out with enough of them on the green (The Drove). */
const LAST_CALL_SEC = 20;

export function startRun(room: Room, mode: Mode): void {
  room.mode = mode;
  room.fieldIdx = 0;
  // A versus match: three different fields, drawn from the pool.
  room.versusFields = room.rng.shuffle([...VERSUS_POOL]).slice(0, 3);
  // The generated roads: a new one each run. The Drove has no last leg (a count of 0).
  room.seed = 1 + room.rng.int(99999);
  room.carry = null;
  startTreats(room);
  room.fieldCount = mode !== 'trials' ? room.versusFields.length : room.course === 'drove' ? 0 : COURSES[room.course].fields.length || 1;
  room.fieldScores = [];
  const dogs = room.rng.shuffle(activeDogs(room));
  // Versus: alternate so teams stay even (humans were added first, so they spread across teams).
  dogs.sort((a, b) => Number(!!a.bot) - Number(!!b.bot)).forEach((d, i) => (d.team = mode === 'versus' ? ((i % 2) as 0 | 1) : 0));
  startField(room);
}

function fieldNow(room: Room): FieldDef {
  if (room.mode !== 'trials') return room.versusFields[room.fieldIdx];
  return isRoute(room.course) ? fieldById(legId(room.course, room.seed, room.fieldIdx)) : COURSES[room.course].fields[room.fieldIdx];
}

export function startField(room: Room): void {
  room.field = fieldNow(room);
  room.sheep = spawnFlock(room);
  room.goats = makeGoats(room);
  startWind(room);
  startWeather(room);
  startTraffic(room);
  startFoxes(room);
  startGate(room);
  layBasket(room);
  room.lastCall = false;
  room.holdFor = [0, 0];
  room.closedPens = [];
  room.doneAt = [null, null];
  room.calm = freshCalm();
  const counts = [0, 0];
  for (const d of activeDogs(room)) {
    const starts = room.field.starts.filter((s) => s.team === d.team);
    const s = starts[counts[d.team]++ % starts.length];
    Object.assign(d, { x: s.x + room.rng.range(-0.5, 0.5), z: s.z + room.rng.range(-0.5, 0.5), dx: 0, dz: 0, stamina: staminaOf(room, d), winded: false, frozen: 0, cower: 0, barkCd: 0, fieldBarks: 0, stillFor: 0, mud: 0 });
  }
  room.phase = 'intro';
  room.timeLeft = INTRO_SEC;
}

/** Sheep a team still has to pen, and how many it has penned. */
/** Challenge pens: how many sheep are in each, and whether its count is exactly right. */
export function penCounts(room: Room): { count: number; quota: number | null; exact: boolean }[] {
  return room.field.pens.map((p) => {
    const count = room.sheep.filter((s) => !s.lost && inPen(p, s.x, s.z)).length;
    return { count, quota: p.quota ?? null, exact: p.quota !== undefined && count === p.quota };
  });
}

/** Shut the gate of every challenge pen whose count is exactly right; open the rest. */
function updateGates(room: Room): void {
  const counts = penCounts(room);
  room.closedPens = room.field.pens.filter((_, i) => counts[i].exact);
}

export function tally(room: Room, team: 0 | 1 | null): { penned: number; total: number } {
  // Challenge fields: only up to each pen's quota counts.
  if (room.field.pens.some((p) => p.quota !== undefined)) {
    const counts = penCounts(room);
    const total = room.field.pens.reduce((n, p) => n + (p.quota ?? 0), 0);
    return { penned: counts.reduce((n, c) => n + Math.min(c.count, c.quota ?? 0), 0), total };
  }
  // Lost sheep (out through a gap) no longer count toward "all in": they cost points instead.
  const mine = room.sheep.filter((s) => (team === null || s.team === team) && !s.lost && s.mood !== MOOD.waiting);
  return { penned: mine.filter((s) => isPenned(room.field, s)).length, total: mine.length };
}

export function tickRound(room: Room, dt: number): void {
  if (room.phase === 'intro') {
    room.timeLeft -= dt;
    if (room.timeLeft <= 0) [room.phase, room.timeLeft] = ['playing', room.field.timeLimit];
    return;
  }
  if (room.phase === 'fieldEnd') {
    room.timeLeft -= dt;
    tickRest(room);
    if (room.timeLeft > 0) return;
    if (room.course === 'drove' && room.mode === 'trials') {
      // Enough of them got in: they rest, and on you go. Not enough: that's as far as it went.
      const home = room.sheep.filter((q) => !q.lost && isPenned(room.field, q));
      if (home.length < needFor(room.fieldIdx)) return finishRun(room);
      room.carry = [...home.map((q) => q.id), ...room.back].slice(0, DROVE_MAX);
      room.back = [];
      room.fieldIdx++;
      return startField(room);
    }
    room.fieldIdx++;
    if (room.fieldIdx < room.fieldCount) return startField(room);
    return finishRun(room);
  }
  if (room.phase !== 'playing') return;
  room.timeLeft -= dt;
  sampleCalm(room, dt);
  updateGates(room);
  noteArrivals(room, (s) => isPenned(room.field, s));
  const teams: (0 | 1 | null)[] = room.mode === 'versus' ? [0, 1] : [null];
  for (const t of teams) {
    const i = t ?? 0;
    const { penned, total } = tally(room, t);
    room.holdFor[i] = total > 0 && penned === total ? room.holdFor[i] + dt : 0;
    if (room.holdFor[i] >= SCORE.holdToFinish && room.doneAt[i] === null) {
      room.doneAt[i] = Math.max(0, room.timeLeft);
      // Versus: the other team plays on. Tell everyone who's in.
      if (room.mode === 'versus') for (const d of activeDogs(room)) room.emit(d.id, { kind: 'toast', text: d.team === i ? 'All yours are in! Hold the gate, or go make mischief.' : 'They have all theirs in. Hurry!' });
    }
  }
  // The Drove: out of time, but enough of them are on the green. One last go at the gate.
  if (room.timeLeft <= 0 && !room.lastCall && room.course === 'drove' && room.mode === 'trials') {
    const home = tally(room, null).penned;
    const near = room.sheep.filter((s) => !s.lost && s.mood !== MOOD.waiting && s.z < -66).length;
    if (home < needFor(room.fieldIdx) && near >= needFor(room.fieldIdx)) {
      [room.lastCall, room.timeLeft] = [true, LAST_CALL_SEC];
      sayAll(room, "They're shutting the gate! Last call, get them in!");
    }
  }
  if (teams.every((t) => room.doneAt[t ?? 0] !== null) || room.timeLeft <= 0) endField(room);
}

export function scoreField(room: Room, team: 0 | 1 | null): FieldScore {
  const { penned, total } = tally(room, team);
  const dogs = activeDogs(room).filter((d) => team === null || d.team === team);
  const barks = dogs.reduce((n, d) => n + d.fieldBarks, 0);
  const all = penned === total && total > 0;
  // Time bonus: the time left when you finished, if they're all still in at the end.
  const doneAt = room.doneAt[team ?? 0];
  const timeBonus = all && doneAt !== null ? Math.round(doneAt * SCORE.perSecondLeft) : 0;
  const calmBonus = calmScore(room, team, barks, penned, total).bonus;
  const goatBonus = room.goats.filter((g) => goatPenned(room, g, team)).length * SCORE.goatPenned;
  const lost = room.sheep.filter((s) => s.lost && (team === null || s.team === team)).length;
  const lostPenalty = lost * HAZARD.lostPenalty;
  // Clean dogs: on a field with mud, points for how clean the team's dogs are at the end.
  const cleanBonus = room.field.mud?.length && dogs.length ? Math.round(HAZARD.cleanBonus * (1 - dogs.reduce((n, d) => n + d.mud, 0) / dogs.length)) : 0;
  // Strays found on the way and brought in.
  const lostOnes = room.field.flocks.flatMap((f) => (f.stray ? f.ids ?? [] : []));
  const strays = room.sheep.filter((s) => lostOnes.includes(s.id) && !s.lost && s.mood !== MOOD.waiting && isPenned(room.field, s)).length;
  const score = Math.max(0, strays * SCORE.stray + penned * SCORE.perSheep + timeBonus + calmBonus + goatBonus + cleanBonus - lostPenalty);
  return { team, penned, total, timeBonus, calmBonus, goatBonus, lost, lostPenalty, cleanBonus, strays, score, roll: rollCall(room, (s) => isPenned(room.field, s)) };
}

export function endField(room: Room): void {
  const teams: (0 | 1 | null)[] = room.mode === 'versus' ? [0, 1] : [null];
  // Only the latest leg keeps its roll call: every snapshot carries these.
  for (const f of room.fieldScores) for (const q of f) delete q.roll;
  room.fieldScores.push(teams.map((t) => scoreField(room, t)));
  for (const d of room.dogs.values()) [d.dx, d.dz] = [0, 0];
  room.phase = 'fieldEnd';
  room.timeLeft = CARD_SEC;
  room.resting = false;
  // The Drove, and enough of them got in: a proper rest, and a treat each.
  if (room.course !== 'drove' || room.mode !== 'trials' || room.fieldScores[room.fieldScores.length - 1][0].penned < needFor(room.fieldIdx)) return;
  room.timeLeft = REST_SEC;
  startRest(room, room.sheep.filter((s) => s.mood !== MOOD.waiting && (s.lost || !isPenned(room.field, s))).map((s) => s.id));
}

export function finishRun(room: Room): void {
  room.phase = 'results';
  room.timeLeft = 0;
  if (room.mode !== 'trials') return;
  const score = room.fieldScores.reduce((n, f) => n + f[0].score, 0);
  const names = activeDogs(room).map((d) => d.look.name);
  room.leaderboard.push({ names, score, mode: 'trials', course: room.course, when: Date.now() });
  room.leaderboard.sort((a, b) => b.score - a.score);
  // Top 10 per course.
  const seen: Record<string, number> = {};
  room.leaderboard = room.leaderboard.filter((row) => (seen[row.course] = (seen[row.course] ?? 0) + 1) <= 10);
}
