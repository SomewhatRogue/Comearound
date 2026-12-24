/**
 * The tractor on the farm road: back and forth across the valley, in no hurry. It never hits
 * anyone. If there's a sheep or a dog in the road ahead it stops, waits, and leans on the horn,
 * which does the flock's nerves no good at all.
 */
import { leftAt, rightAt } from '../shared/valley';
import { TRACTOR } from '../shared/tuning';
import type { Room } from './state';

export interface Tractor { x: number; dir: 1 | -1; honks: number; honkCd: number; rest: number; stopped: boolean }

export function startTractor(room: Room): void {
  room.tractor = room.field.drive ? { x: -TRACTOR.turn, dir: 1, honks: 0, honkCd: 0, rest: 0, stopped: false } : null;
}

export function tickTractor(room: Room, dt: number): void {
  const t = room.tractor;
  const d = room.field.drive;
  if (!t || !d) return;
  t.honkCd = Math.max(0, t.honkCd - dt);
  if (t.rest > 0) return void (t.rest -= dt);
  // Anyone in the road ahead?
  const ahead = (o: { x: number; z: number }) => Math.abs(o.z - d.road.z) < d.road.w / 2 + 0.6 && (o.x - t.x) * t.dir > -1.5 && (o.x - t.x) * t.dir < TRACTOR.sees;
  const blocked = room.sheep.some((s) => !s.lost && ahead(s)) || [...room.dogs.values()].some((q) => !q.spectator && ahead(q));
  t.stopped = blocked;
  if (blocked) {
    if (t.honkCd <= 0) {
      t.honkCd = TRACTOR.honkEvery;
      t.honks++;
      room.noises.push({ kind: 'bleat', x: t.x, z: d.road.z, by: null, power: 0.7 });
    }
    return;
  }
  t.x += t.dir * TRACTOR.speed * dt;
  if (t.x * t.dir > TRACTOR.turn) {
    t.dir = -t.dir as 1 | -1;
    t.rest = TRACTOR.rest;
  }
}

/** Sheep near the moving tractor edge away from it, along the lane rather than along the road. */
export function tractorPush(room: Room, s: { x: number; z: number }): { az: number; push: number } {
  const t = room.tractor;
  const d = room.field.drive;
  if (!t || !d || t.rest > 0 || t.x < leftAt(d, d.road.z) - 6 || t.x > rightAt(d, d.road.z) + 6) return { az: 0, push: 0 };
  const dist = Math.hypot(s.x - t.x, s.z - d.road.z);
  if (dist > TRACTOR.scare) return { az: 0, push: 0 };
  const k = 1 - dist / TRACTOR.scare;
  return { az: (s.z >= d.road.z ? 1 : -1) * k * 7, push: k };
}
