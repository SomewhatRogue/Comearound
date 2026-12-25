/**
 * The shut gate: sheep wait at it until a dog has been round through the jumps and rung the bell on
 * the far side. Once it's open it stays open.
 */
import { GATE } from '../shared/tuning';
import { MOOD } from '../shared/valley';
import { sayAll, type Room } from './state';

export function startGate(room: Room): void {
  room.shut = !!room.field.drive?.gate;
  [room.waitT, room.sweptAt] = [0, -99];
}

/** Is a flock standing here waiting at the gate? */
export const atGate = (room: Room, z: number): boolean => {
  const g = room.shut ? room.field.drive?.gate : undefined;
  return !!g && z > g.z && z - g.z < 13;
};

export function tickGate(room: Room, dt: number): void {
  const g = room.field.drive?.gate;
  if (!room.shut || !g) return;
  for (const d of room.dogs.values()) {
    if (d.spectator || d.z > g.z - 0.3 || Math.hypot(d.x - g.bell.x, d.z - g.bell.z) > GATE.bell) continue;
    room.shut = false;
    room.emit(d.id, { kind: 'feat', what: 'bell' });
    return sayAll(room, `${d.look.name} rang the bell. The gate's open!`);
  }
  const out = room.sheep.filter((s) => !s.lost && s.mood !== MOOD.waiting);
  if (out.filter((s) => atGate(room, s.z)).length < out.length * 0.4) return;
  if (!room.waitT) sayAll(room, "The gate's shut! One of you go round the side, over the jumps, and ring the bell.");
  room.waitT += dt;
}
