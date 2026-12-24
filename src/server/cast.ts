/**
 * The named sheep of the Long Drive. Each has one habit you can feel and learn to work with:
 * - **leader (Duchess):** can't bear anyone in front of her. Every so often, finding herself behind,
 *   she runs for the head of the flock. The others drift after her.
 * - **bolter (Bolt):** takes fright at nothing, often, and runs further than anyone.
 * - **greedy (Pudding):** heads for turnips and clover in smelling range and stays to eat.
 * - **loner (Trouble):** doesn't care for company, and every so often sets off on her own (not while a dog is watching).
 * - **lamb (Button):** not scared of a gentle dog: she trots after the nearest one, and would
 *   rather it was a player than a bot.
 * `habit()` runs once per sheep per tick and returns changes to how that sheep feels the world.
 */
import { castOf, inside, MOOD, nextWay } from '../shared/valley';
import { DOG } from '../shared/tuning';
import { isDown } from './dogs';
import type { Dog, Room, Sheep } from './state';

/** What each named sheep got up to, for the roll call at the end. */
export interface RollStat { id: number; order: number; count: number }

export interface Quirk {
  /** Extra steering. */
  ax: number;
  az: number;
  /** Scales on: flight distance, company (cohesion), top speed, frights at nothing, bark kick. */
  flight: number;
  company: number;
  speed: number;
  spook: number;
  kick: number;
}
const PLAIN: Quirk = { ax: 0, az: 0, flight: 1, company: 1, speed: 1, spook: 1, kick: 1 };

/** The flock drifts after Duchess from this close, and after anyone who's over the bridge from much further. */
const FOLLOW_NEAR = 10;
const FOLLOW_ACROSS = 30;
/** Seconds of turnips before Pudding has had enough of them. */
const FILL = 9;

function toward(s: Sheep, x: number, z: number, k: number): [number, number] {
  const d = Math.hypot(x - s.x, z - s.z) || 1;
  return [((x - s.x) / d) * k, ((z - s.z) / d) * k];
}

export function habit(room: Room, s: Sheep, dogs: Dog[], penned: boolean, dt: number): Quirk {
  const drive = room.field.drive;
  if (!drive) return PLAIN;
  const who = castOf(s.id);
  const q: Quirk = { ...PLAIN };
  s.quirkT = Math.max(0, (s.quirkT ?? 0) - dt);
  if (s.quirkT <= 0) s.mood = MOOD.none;
  if (penned) return q;
  const count = (n = 1) => (s.deeds = (s.deeds ?? 0) + n);

  if (who?.habit !== 'loner' && s.mood !== MOOD.racing) followOn(room, s, q);

  switch (who?.habit) {
    case 'leader': {
      q.spook = 0.4;
      q.company = 0.8;
      s.planT = (s.planT ?? 12) - dt;
      if (s.mood === MOOD.racing) {
        const on = nextWay(drive, s.z) ?? room.field.pens[0];
        q.speed = 1.3;
        q.company = 0.1;
        [q.ax, q.az] = toward(s, on.x, on.z, 4);
      } else if (s.planT <= 0 && room.sheep.filter((o) => !o.lost && o.z < s.z - 1.5 && Math.hypot(o.x - s.x, o.z - s.z) < 14).length >= 3) {
        // Three of them in front of her. No.
        [s.mood, s.quirkT, s.planT] = [MOOD.racing, 2.6, room.rng.range(24, 40)];
        count();
      }
      break;
    }
    case 'bolter':
      q.flight = 1.15;
      q.speed = 1.25;
      q.kick = 1.5;
      // One good fright, then she's fairly sensible for a while: an event, not a constant.
      s.planT = (s.planT ?? 9) - dt;
      if (s.planT > 0) {
        if (s.mood !== MOOD.bolting) [q.flight, q.speed, q.kick, q.spook] = [1.08, 1.1, 1.1, 1];
        break;
      }
      q.spook = 5;
      if (s.startle > 0.7) {
        [s.mood, s.quirkT] = [MOOD.bolting, 2];
        s.planT = room.rng.range(15, 26);
        count();
      }
      break;
    case 'greedy': {
      q.speed = 0.85;
      const at = drive.tasty.findIndex((t, i) => !((s.full ?? 0) & (1 << i)) && Math.hypot(t.x - s.x, t.z - s.z) < t.r + 11);
      const patch = drive.tasty[at];
      // Left alone she eats her fill of a patch, then moves on; a push gets her going sooner.
      if (!patch || s.startle > 0.3) break;
      const d = Math.hypot(patch.x - s.x, patch.z - s.z);
      if (d > patch.r * 0.6) [q.ax, q.az] = toward(s, patch.x, patch.z, 2.1);
      else {
        // Head down. Takes a firmer push than most to shift.
        q.flight = 0.72;
        q.company = 0.1;
        count(dt);
        s.fed = (s.fed ?? 0) + dt;
        if (s.fed > FILL) [s.full, s.fed] = [(s.full ?? 0) | (1 << at), 0];
        [s.mood, s.quirkT] = [MOOD.eating, 0.5];
      }
      break;
    }
    case 'loner': {
      q.company = 0.2;
      q.flight = 0.9;
      s.planT = (s.planT ?? 14) - dt;
      // Watched, she behaves.
      const watched = dogs.some((d) => Math.hypot(d.x - s.x, d.z - s.z) < 6.5);
      if (s.planT <= 0 && watched) s.planT = 3;
      else if (s.planT <= 0) {
        // Off she goes: sideways or back the way she came, never helpfully forward.
        s.planT = room.rng.range(20, 32);
        const a = room.rng.range(-0.3, Math.PI + 0.3);
        [s.gx, s.gz] = [s.x + Math.cos(a) * 7, s.z + Math.sin(a) * 7];
        [s.mood, s.quirkT] = [MOOD.sneaking, 3.5];
        count();
      }
      if (s.mood === MOOD.sneaking) [q.ax, q.az] = toward(s, s.gx ?? s.x, s.gz ?? s.z, 3);
      break;
    }
    case 'lamb': {
      // The nearest dog behaving itself is her mum.
      const far = (o: Dog) => Math.hypot(o.x - s.x, o.z - s.z) + (o.bot ? 4 : 0);
      const mum = dogs.filter((d) => d.posture !== 'sprint' && d.cower <= 0).sort((a, b) => far(a) - far(b))[0];
      const d = mum ? Math.hypot(mum.x - s.x, mum.z - s.z) : 99;
      q.speed = 1.12;
      if (mum && d < 8 && s.startle < 0.3) {
        q.flight = 0;
        q.company = 0.25;
        if (d > DOG.radius + 1.3) [q.ax, q.az] = toward(s, mum.x, mum.z, isDown(mum) ? 1.4 : 3.4);
        if (s.mood !== MOOD.following) count();
        [s.mood, s.quirkT] = [MOOD.following, 1.2];
      }
      break;
    }
  }
  return q;
}

/** Over the bridge after whoever's already across, or a gentle drift after Duchess when she's near and ahead. */
function followOn(room: Room, s: Sheep, q: Quirk): void {
  const st = room.field.streams?.[0];
  const br = st?.bridges[0];
  if (st && br && s.z > br.z - st.w / 2 - 2.5 && Math.hypot(br.x - s.x, br.z - s.z) < FOLLOW_ACROSS && room.sheep.some((o) => !o.lost && o.z < br.z - st.w / 2)) {
    // Line up on the near end of the bridge, then over and clear of the far end.
    const near = { x: br.x, z: br.z + st.w / 2 + 1.6 };
    const lined = Math.abs(s.x - br.x) < br.w / 2 - 0.7 && s.z < near.z + 1.4;
    const [ax, az] = lined ? toward(s, br.x, br.z - st.w - 3, 3) : toward(s, near.x, near.z, 1.9);
    [q.ax, q.az] = [q.ax + ax, q.az + az];
    return;
  }
  const lead = room.sheep.find((o) => o.id === 1);
  if (!lead || lead.lost || lead === s) return;
  const d = Math.hypot(lead.x - s.x, lead.z - s.z);
  if (d < FOLLOW_NEAR && d > 2 && lead.z < s.z - 1 && Math.hypot(lead.vx, lead.vz) > 0.5) {
    const [ax, az] = toward(s, lead.x, lead.z, 1);
    [q.ax, q.az] = [q.ax + ax, q.az + az];
  }
}

/** Note who's home, in what order (tickRound). */
export function noteArrivals(room: Room, isIn: (s: Sheep) => boolean): void {
  if (!room.field.drive) return;
  let n = room.sheep.reduce((m, s) => Math.max(m, s.order ?? 0), 0);
  for (const s of room.sheep) if (!s.order && !s.lost && isIn(s)) s.order = ++n;
}

/** The roll call: every named sheep, whether she made it, and how much of her habit you saw. */
export function rollCall(room: Room, isIn: (s: Sheep) => boolean): RollStat[] | undefined {
  if (!room.field.drive) return undefined;
  return room.sheep.filter((s) => castOf(s.id) && s.mood !== MOOD.waiting).map((s) => ({ id: s.id, order: !s.lost && isIn(s) ? s.order || 1 : 0, count: Math.round(s.deeds ?? 0) }));
}

/** Keep a grazing spot inside the valley's walls. */
export function insideDrive(room: Room, x: number, z: number, home: { x: number; z: number }): [number, number] {
  const d = room.field.drive;
  return !d || inside(d, x, z) > 1.6 ? [x, z] : [home.x, home.z];
}
