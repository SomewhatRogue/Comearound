/**
 * The fox. Lies up outside the wall until the flock comes by, then keeps pace with it, out of reach,
 * watching for whoever is furthest from any dog. Leave her alone too long and it slinks in, pounces
 * and drags her off over the wall: bark, or run at it, and it drops her. A dog coming close, or a
 * bark, sends it away for a while.
 */
import { FOX } from '../shared/tuning';
import { MOOD, castOf, leftAt, rightAt, trackAt } from '../shared/valley';
import { isDown } from './dogs';
import { isPenned } from './flock';
import { sayAll, type Dog, type Room, type Sheep } from './state';
import { PERK, TRICK } from '../shared/treats';
import { has } from './treats';

export interface Fox { id: number; x: number; z: number; rot: number; mood: 'hide' | 'stalk' | 'dash' | 'drag' | 'run'; sheep: number; t: number; home: { x: number; z: number } }

export function startFoxes(room: Room): void {
  room.foxes = (room.field.drive?.foxes ?? []).map((f, i) => ({ id: i + 1, x: f.x, z: f.z, rot: f.x > 0 ? -1.5 : 1.5, mood: 'hide', sheep: 0, t: 0, home: { ...f } }));
}

const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

export function tickFoxes(room: Room, dt: number): void {
  if (!room.foxes.length) return;
  const dogs = [...room.dogs.values()].filter((d) => !d.spectator);
  const out = room.sheep.filter((s) => !s.lost && s.mood !== MOOD.waiting && s.mood !== MOOD.swept && !isPenned(room.field, s));
  const alone = (s: Sheep) => Math.min(99, ...dogs.map((d) => gap(d, s)));
  for (const f of room.foxes) {
    f.t = Math.max(0, f.t - dt);
    const go = (to: { x: number; z: number }, speed: number) => {
      const d = gap(to, f) || 1;
      const k = Math.min(1, (speed * dt) / d);
      f.x += (to.x - f.x) * k;
      f.z += (to.z - f.z) * k;
      f.rot = Math.atan2(to.x - f.x || 0.01, to.z - f.z);
      return d;
    };
    const drop = () => {
      const s = room.sheep.find((q) => q.id === f.sheep && q.mood === MOOD.carried);
      if (s) Object.assign(s, { mood: MOOD.none, quirkT: 0, startle: 1, fear: 1 });
      return s;
    };
    // Seen off: a bark it can hear, or a dog getting close (one lying still doesn't count).
    const bark = room.noises.find((n) => n.kind === 'bark' && gap(n, f) < FOX.hears * (n.far ?? 1));
    // A guard dog, or one that's rolled in something, it won't go near.
    const wide = (d: Dog) => (d.rolledT > 0 ? TRICK.rolledRange : has(d, 'guard') ? PERK.guard : 0);
    const near = dogs.find((d) => gap(d, f) < Math.max(wide(d), f.mood === 'drag' ? FOX.dropAt : FOX.shy) && (wide(d) || !isDown(d)));
    if (f.mood !== 'hide' && f.mood !== 'run' && (bark || near)) {
      const by = near?.id ?? bark?.by;
      if (by && f.mood !== 'stalk' || by && f.sheep) room.emit(by, { kind: 'feat', what: 'fox' });
      const s = f.mood === 'drag' ? drop() : undefined;
      if (s) sayAll(room, `${castOf(s.id)?.name ?? 'The sheep'} is safe! The fox let go.`);
      [f.mood, f.t, f.sheep] = ['run', room.rng.range(...FOX.away) * (room.field.drive?.mercy ?? 1), 0];
      continue;
    }
    if (f.mood === 'run') {
      if (go(f.home, FOX.run) < 0.6 && f.t <= 0) f.mood = 'stalk';
      continue;
    }
    if (f.mood === 'drag') {
      const s = room.sheep.find((q) => q.id === f.sheep);
      const drive = room.field.drive!;
      const side = f.x < trackAt(drive, f.z) ? -1 : 1;
      const den = { x: (side < 0 ? leftAt(drive, f.z) : rightAt(drive, f.z)) + side * 7, z: f.z };
      const left = go(den, FOX.drag);
      if (s) Object.assign(s, { x: f.x - Math.sin(f.rot) * 1.1, z: f.z - Math.cos(f.rot) * 1.1, rot: f.rot, vx: 0, vz: 0 });
      if (left < 0.8) {
        if (s) {
          [s.lost, s.mood] = [true, MOOD.carried];
          sayAll(room, `The fox got away with ${castOf(s.id)?.name ?? 'a sheep'}.`);
        }
        [f.mood, f.t, f.sheep] = ['run', FOX.fed * (room.field.drive?.mercy ?? 1), 0];
      }
      continue;
    }
    // Lying low until the flock first comes by.
    if (f.mood === 'hide' && !out.some((s) => gap(s, f) < FOX.sees)) continue;
    if (f.mood === 'hide') f.mood = 'stalk';
    // Whoever's furthest from a dog, and not already spoken for.
    const taken = room.foxes.map((q) => (q === f ? 0 : q.sheep));
    const pick = out.filter((s) => !taken.includes(s.id)).sort((a, b) => Math.min(30, alone(b)) - Math.min(30, alone(a)) + (gap(a, f) - gap(b, f)) * 0.12)[0];
    if (!pick) {
      f.sheep = 0;
      go(f.home, FOX.stalk);
      continue;
    }
    f.sheep = pick.id;
    const drive = room.field.drive!;
    if (f.mood === 'stalk' && alone(pick) < FOX.nerve) {
      // Too well minded: keep pace behind the wall, and wait.
      const side = Math.sign(f.home.x - trackAt(drive, f.home.z)) || 1;
      f.home = { x: (side < 0 ? leftAt(drive, pick.z) : rightAt(drive, pick.z)) + side * 3.5, z: pick.z };
      go(f.home, gap(f.home, f) > 14 ? FOX.dash : FOX.prowl);
      continue;
    }
    const d = go(pick, f.mood === 'dash' ? FOX.dash : gap(pick, f) > 16 ? FOX.prowl : FOX.stalk);
    if (f.mood === 'stalk' && d < FOX.pounce) f.mood = 'dash';
    if (d < 0.9) {
      f.mood = 'drag';
      pick.mood = MOOD.carried;
      sayAll(room, `A fox has ${castOf(pick.id)?.name ?? 'a sheep'}! Bark, or run at it!`);
    }
  }
}

/** Sheep don't like it either: they shy away from a fox they can see coming. */
export function foxPush(room: Room, s: Sheep): { ax: number; az: number; push: number } {
  let [ax, az, push] = [0, 0, 0];
  for (const f of room.foxes) {
    if (f.mood === 'hide' || f.mood === 'run') continue;
    const d = gap(f, s) || 0.01;
    // Slinking, it gets close before they notice.
    const r = f.mood === 'stalk' ? 3.2 : 6;
    if (d > r) continue;
    const k = 1 - d / r;
    ax += ((s.x - f.x) / d) * k * 5;
    az += ((s.z - f.z) / d) * k * 5;
    push = Math.max(push, k * 0.8);
  }
  return { ax, az, push };
}
