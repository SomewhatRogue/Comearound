/**
 * What's on the roads across a long drive.
 * - The tractor goes back and forth in no hurry and never hits anyone: with a sheep or a dog ahead it
 *   stops, waits and leans on the horn, which does the flock's nerves no good at all.
 * - The post van comes through fast every few seconds and does not stop. You can hear it coming. A
 *   sheep in its way gets bumped: over she goes, up she sits, and she takes herself home (out of the
 *   run). A dog gets a fright.
 */
import { leftAt, rightAt } from '../shared/valley';
import { TRACTOR, VAN } from '../shared/tuning';
import { MOOD, castOf } from '../shared/valley';
import { sayAll, type Room } from './state';

export interface Vehicle { kind: 'tractor' | 'van'; z: number; x: number; dir: 1 | -1; honks: number; honkCd: number; rest: number; stopped: boolean; bumped: number }

export function startTraffic(room: Room): void {
  room.traffic = (room.field.drive?.roads ?? []).map((r) => ({ kind: r.kind, z: r.z, x: r.kind === 'van' ? -VAN.turn : -TRACTOR.turn, dir: 1, honks: 0, honkCd: 0, rest: r.kind === 'van' ? 3 : 0, stopped: false, bumped: 0 }));
}

export function tickTraffic(room: Room, dt: number): void {
  for (const t of room.traffic) {
    t.honkCd = Math.max(0, t.honkCd - dt);
    if (t.rest > 0) t.rest -= dt;
    else if (t.kind === 'van') van(room, t, dt);
    else tractor(room, t, dt);
  }
}

function turnRound(t: Vehicle, at: number, rest: number): void {
  if (t.x * t.dir <= at) return;
  t.dir = -t.dir as 1 | -1;
  t.rest = rest;
}

function honk(room: Room, t: Vehicle, every: number): void {
  if (t.honkCd > 0) return;
  t.honkCd = every;
  t.honks++;
  room.noises.push({ kind: 'bleat', x: t.x, z: t.z, by: null, power: 0.7 });
}

const inRoad = (t: Vehicle, o: { x: number; z: number }, more: number, sees: number) => Math.abs(o.z - t.z) < 2 + more && (o.x - t.x) * t.dir > -1.5 && (o.x - t.x) * t.dir < sees;
const walkers = (room: Room) => [...room.dogs.values()].filter((q) => !q.spectator);

function tractor(room: Room, t: Vehicle, dt: number): void {
  t.stopped = room.sheep.some((s) => !s.lost && inRoad(t, s, 0.6, TRACTOR.sees)) || walkers(room).some((q) => inRoad(t, q, 0.6, TRACTOR.sees));
  if (t.stopped) return honk(room, t, TRACTOR.honkEvery);
  t.x += t.dir * TRACTOR.speed * dt;
  turnRound(t, TRACTOR.turn, TRACTOR.rest);
}

function van(room: Room, t: Vehicle, dt: number): void {
  if (room.sheep.some((s) => !s.lost && inRoad(t, s, 0.4, VAN.honkAt))) honk(room, t, 1.1);
  t.x += t.dir * VAN.speed * dt;
  for (const s of room.sheep) {
    if (s.lost || s.mood === MOOD.waiting || Math.abs(s.z - t.z) > VAN.half || Math.abs(s.x - t.x) > VAN.long) continue;
    // Two at most each time through: the rest leap out of the way.
    if (t.bumped >= 2) {
      const side = s.z >= t.z ? 1 : -1;
      Object.assign(s, { vz: side * 9, startle: 1, fear: 1 });
      continue;
    }
    t.bumped++;
    [s.lost, s.mood] = [true, MOOD.bumped];
    sayAll(room, `${castOf(s.id)?.name ?? 'A sheep'} got bumped by the van. Just dizzy, but she's going home.`);
  }
  for (const d of walkers(room)) if (d.cower <= 0 && Math.abs(d.z - t.z) < VAN.half && Math.abs(d.x - t.x) < VAN.long) d.cower = 1.4;
  if (t.x * t.dir > VAN.turn) t.bumped = 0;
  turnRound(t, VAN.turn, room.rng.range(...VAN.rest) * (0.4 + 0.6 * (room.field.drive?.mercy ?? 1)));
}

/** Sheep near something moving edge away from it, along the lane rather than along the road. */
export function trafficPush(room: Room, s: { x: number; z: number }): { az: number; push: number } {
  const d = room.field.drive;
  if (!d) return { az: 0, push: 0 };
  for (const t of room.traffic) {
    const scare = t.kind === 'van' ? VAN.scare : TRACTOR.scare;
    if (t.rest > 0 || t.x < leftAt(d, t.z) - 6 - scare / 2 || t.x > rightAt(d, t.z) + 6 + scare / 2) continue;
    const dist = Math.hypot((s.x - t.x) * (t.kind === 'van' ? 0.7 : 1), s.z - t.z);
    if (dist > scare) continue;
    const k = 1 - dist / scare;
    return { az: (s.z >= t.z ? 1 : -1) * k * 7, push: k };
  }
  return { az: 0, push: 0 };
}

/** Is it a bad moment to be on this road? (For the bots: they wait for a gap, as you would.) */
export function vanDue(room: Room, z: number): boolean {
  return room.traffic.some((t) => t.kind === 'van' && Math.abs(t.z - z) < 9 && (t.rest > 0 ? t.rest < 2.2 : (t.x * t.dir) < 14));
}
