/**
 * A river with a current. Everything stood in it is carried along; a sheep who drifts off the
 * bottom of the ford goes under and away, and washes up further down, where somebody has to go and
 * fetch her. Nobody drowns: she comes out wet and cross.
 */
import { currentAt, distToSeg, type Stream } from '../shared/field';
import { RIVER } from '../shared/tuning';
import { MOOD, castOf, leftAt, rightAt } from '../shared/valley';
import { sayAll, type Room, type Sheep } from './state';

/** The middle of the water at this x. */
export function riverZ(s: Stream, x: number): number {
  for (let i = 0; i < s.pts.length - 1; i++) {
    const [ax, az] = s.pts[i];
    const [bx, bz] = s.pts[i + 1];
    if (x >= ax && x <= bx) return az + ((bz - az) * (x - ax)) / (bx - ax || 1);
  }
  return s.pts[0][1];
}

/** A sheep in the ford: slowed, carried, and off she goes if she's reached the bottom of it. */
export function tickWade(room: Room, s: Sheep, dt: number): void {
  const c = currentAt(room.field, s.x, s.z);
  if (!c) return;
  s.x += c.x * RIVER.sheep * dt;
  s.z += c.z * RIVER.sheep * dt;
  const r = room.field.streams!.find((q) => q.current)!;
  const ford = r.bridges[0];
  const down = Math.sign(r.current!);
  const mid = riverZ(r, s.x);
  if (Math.abs(s.z - mid) > r.w / 2 - 0.3 || (s.x - ford.x) * down < ford.w / 2 - 0.8) return;
  // Which bank she'll come out on: the one she was nearer.
  Object.assign(s, { mood: MOOD.swept, quirkT: room.rng.range(...RIVER.ashore), gz: s.z > mid ? 1 : -1, fear: 1 });
  if (room.sweptAt < room.clock - 5) sayAll(room, `${castOf(s.id)?.name ?? 'A sheep'} has been swept off! She'll wash up downstream.`);
  room.sweptAt = room.clock;
}

/** On her way down the river, on her back, until there's a bank to climb out on. */
export function tickSwept(room: Room, s: Sheep, dt: number): void {
  const r = room.field.streams?.find((q) => q.current);
  const d = room.field.drive;
  if (!r || !d) return void (s.mood = MOOD.none);
  const down = Math.sign(r.current!);
  s.x += down * RIVER.swept * dt;
  s.z = riverZ(r, s.x) + Math.sin(s.x * 1.3 + s.id) * 0.5;
  s.rot += dt * 2.2;
  s.quirkT = (s.quirkT ?? 0) - RIVER.swept * dt;
  const edge = down > 0 ? rightAt(d, s.z) - s.x : s.x - leftAt(d, s.z);
  if (s.quirkT > 0 && edge > 3) return;
  const bank = s.gz ?? 1;
  s.z = riverZ(r, s.x) + bank * (r.w / 2 + 1);
  Object.assign(s, { mood: MOOD.none, vx: 0, vz: bank * 1.5, wx: s.x, wz: s.z + bank * 2, fear: 0.4, quirkT: 0 });
}

export const wet = (f: { streams?: Stream[] }, x: number, z: number): boolean => (f.streams ?? []).some((s) => s.pts.slice(1).some((p, i) => distToSeg(x, z, { ax: s.pts[i][0], az: s.pts[i][1], bx: p[0], bz: p[1] }) < s.w / 2));
